import { execFile, type ExecFileException } from 'node:child_process';
import { win32 } from 'node:path';
import { promisify } from 'node:util';
import { crc32 } from 'node:zlib';

const run = promisify(execFile);

/** Providers cap images near 5 MB once base64-encoded. ponytail: refuse larger PNGs; downscale if real screenshots hit it. */
export const MAX_IMAGE_BYTES = 3_750_000;
const MAX_EDGE = 8192;
const MAX_PIXELS = 16_777_216;
const PNG_DEPTHS: Record<number, number[]> = {
  0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16],
};

// A copied bitmap first, else the first image file copied in Explorer. Prints base64 PNG, or nothing.
const WINDOWS_SCRIPT = [
  'Add-Type -AssemblyName System.Windows.Forms, System.Drawing',
  '$image = [Windows.Forms.Clipboard]::GetImage()',
  "if (-not $image) { $file = [Windows.Forms.Clipboard]::GetFileDropList() | Where-Object { $_ -match '\\.(png|jpe?g|gif|bmp|webp)$' } | Select-Object -First 1; if ($file) { $image = [Drawing.Image]::FromFile($file) } }",
  'if ($image) { $stream = New-Object IO.MemoryStream; $image.Save($stream, [Drawing.Imaging.ImageFormat]::Png); [Convert]::ToBase64String($stream.ToArray()) }',
].join('; ');

// Request raw image data only. Never interpret clipboard text, file URLs or paths on POSIX.
const MAC_SCRIPT = `
  ObjC.import('AppKit');
  const png = $.NSPasteboard.generalPasteboard.dataForType($.NSPasteboardTypePNG);
  if (!png.isNil()) $.NSFileHandle.fileHandleWithStandardOutput.writeData(png);
  void 0;
`;

function clipboardReader() {
  const { WAYLAND_DISPLAY, XDG_RUNTIME_DIR, DISPLAY, XAUTHORITY, HOME } = process.env;
  if (process.platform === 'win32') {
    const file = win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    return { file, args: ['-NoProfile', '-NonInteractive', '-STA', '-Command', WINDOWS_SCRIPT], env: process.env };
  }
  if (process.platform === 'darwin') {
    return { file: '/usr/bin/osascript', args: ['-l', 'JavaScript', '-e', MAC_SCRIPT], env: { HOME } };
  }
  if (process.platform !== 'linux') throw new Error('Image paste requires Windows, macOS or Linux.');
  if (WAYLAND_DISPLAY) {
    return { file: '/usr/bin/wl-paste', args: ['--no-newline', '--type', 'image/png'], env: { WAYLAND_DISPLAY, XDG_RUNTIME_DIR } };
  }
  if (DISPLAY) {
    return { file: '/usr/bin/xclip', args: ['-selection', 'clipboard', '-out', '-target', 'image/png'], env: { DISPLAY, XAUTHORITY, HOME } };
  }
  throw new Error('Image paste requires a Wayland or X11 display.');
}

// MIME labels come from the clipboard owner. Check PNG framing and bounds before forwarding any bytes.
function checkedPng(bytes: Buffer): Buffer {
  const invalid = new Error('Copy a single PNG screenshot and try again.');
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error('Clipboard images must be at most 3.75 MB.');
  if (bytes.length < 57 || bytes.readBigUInt64BE(0) !== 0x89504e470d0a1a0an ||
      bytes.readUInt32BE(8) !== 13 || bytes.toString('latin1', 12, 16) !== 'IHDR') throw invalid;
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  if (!width || !height || width > MAX_EDGE || height > MAX_EDGE || width * height > MAX_PIXELS) {
    throw new Error('Clipboard images must fit within 8192 pixels per side and 16,777,216 pixels total.');
  }
  // IHDR bit depth, color type, compression, filter and interlace methods.
  if (!PNG_DEPTHS[bytes[25]]?.includes(bytes[24]) || bytes[26] || bytes[27] || bytes[28] > 1) throw invalid;
  let hasData = false;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('latin1', offset + 4, offset + 8);
    const end = offset + 8 + length;
    if (!/^[A-Za-z]{4}$/.test(type) || end + 4 > bytes.length || crc32(bytes.subarray(offset + 4, end)) !== bytes.readUInt32BE(end) ||
        (type === 'IHDR' && offset !== 8) || type === 'acTL') throw invalid;
    if (type === 'IDAT' && length) hasData = true;
    if (type === 'IEND') {
      if (length || !hasData || end + 4 !== bytes.length) throw invalid;
      return bytes;
    }
    offset = end + 4;
  }
  throw invalid;
}

/** PNG bytes from an explicit paste, or undefined for an empty helper response. */
export async function readClipboardImage(): Promise<Buffer | undefined> {
  const { file, args, env } = clipboardReader();
  const windows = process.platform === 'win32';
  const { stdout } = await run(file, args, {
    env, windowsHide: true, timeout: 15_000, killSignal: 'SIGKILL', encoding: 'buffer',
    maxBuffer: windows ? Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 2 : MAX_IMAGE_BYTES,
  }).catch((error: ExecFileException) => {
    // wl-paste also exits 1 for display failures. Only these diagnostics mean no PNG.
    if (file === '/usr/bin/wl-paste' && error.code === 1 && !error.killed && !error.signal) {
      const firstLine = error.stderr?.toString().split('\n', 1)[0];
      if (firstLine === 'Nothing is copied' || firstLine === 'Clipboard content is not available as requested type "image/png"') {
        return { stdout: Buffer.alloc(0) };
      }
    }
    // execFile errors can contain raw stderr or clipboard text.
    if (error.code === 'ENOENT') throw new Error(`Image paste requires ${file}.`);
    if (error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') throw new Error('Clipboard images must be at most 3.75 MB.');
    throw new Error('Could not read the clipboard. Copy a PNG screenshot and try again.');
  });
  if (!stdout.length) return undefined;
  if (!windows) return checkedPng(stdout);
  const text = stdout.toString('latin1').trim();
  if (!text) return undefined;
  if (!/^[A-Za-z0-9+/]+=*$/.test(text)) throw new Error('The clipboard image could not be read.');
  return checkedPng(Buffer.from(text, 'base64'));
}
