import * as fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Type } from 'typebox';
import { learnPathInside, realLearnDirectory, writeLearnExclusive } from '../agent/neura/learn-files.ts';
import { OPENUI_FORMAT, OPENUI_MAX_SOURCE, renderOpenUIDocument } from '../agent/neura/openui.ts';
import type { ToolDefinition, ToolResult } from './runtime.ts';

export const VISUAL_TOOL = 'publish_visual';
const notice = (text: string): ToolResult => ({ content: [{ type: 'text', text }], modelOnly: true });
const runFile = promisify(execFile);
// Unknown or network-backed filesystems fall back to text without creating a file.
const linuxLocalTypes = new Set([0xef53, 0x01021994, 0x9123683e, 0x58465342, 0x2fc12fc1]); // ext, tmpfs, btrfs, xfs, zfs
async function localTemp(signal?: AbortSignal): Promise<string | null> {
  const requested = path.resolve(os.tmpdir());
  if (process.platform === 'win32') {
    const drive = path.parse(requested).root;
    if (!/^[A-Za-z]:\\$/.test(drive)) return null;
    const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    // The only interpolated input is a validated drive letter. No model data reaches this process.
    const { stdout } = await runFile(powershell, ['-NoProfile', '-NonInteractive', '-Command', `[int]([IO.DriveInfo]::new('${drive}').DriveType)`], { signal, timeout: 5000, windowsHide: true });
    if (stdout.trim() !== '3') return null; // DriveType.Fixed
    const real = await realLearnDirectory(requested);
    return path.parse(real).root.toLowerCase() === drive.toLowerCase() ? real : null;
  }
  if (process.platform !== 'linux') return null;
  const real = await realLearnDirectory(requested);
  return linuxLocalTypes.has((await fs.statfs(real)).type) ? real : null;
}

const description = `Publish an offline visual alongside your normal answer. Use when requested or when a multi-step trace, workflow, comparison, or measured chart would make the answer materially clearer. Skip for simple replies, code-only responses, and requests for text only. Use only facts already known; do not present guesses as results. Publish after relevant work and validation are complete. Do not call it just to announce that an edit was made. ${OPENUI_FORMAT}`;

export function visualTool(workspace: string, mode: 'work' | 'yolo', current: () => boolean, markdown: boolean): ToolDefinition {
  let used = false;
  return {
    name: VISUAL_TOOL, description, omitReplayInput: true,
    parameters: Type.Object({ program: Type.String({ minLength: 1, maxLength: OPENUI_MAX_SOURCE }) }, { additionalProperties: false }),
    async execute(input, { signal }) {
      function fence() {
        signal?.throwIfAborted();
        if (!current()) throw new Error('Visual turn is no longer active.');
      }
      fence();
      if (used) return notice('Only one visual per turn. Continue with the normal text answer.');
      const html = renderOpenUIDocument(input?.program, mode);
      if (!html) return notice('Visual not rendered: use a supported static OpenUI component with valid literal data, or continue in text.');
      used = true;
      try {
        const temp = await localTemp(signal);
        if (!temp || learnPathInside(workspace, temp)) return notice('Visual storage requires a local temporary directory outside the workspace. Continue in text.');
        fence();
        // App-selected scratch directory and filename; no model-chosen path or overwrite.
        const folder = await fs.mkdtemp(path.join(temp, 'neura-visual-'));
        fence();
        await writeLearnExclusive(folder, 'visual.html', html, 256 * 1024);
        fence();
        const url = pathToFileURL(path.join(folder, 'visual.html')).href;
        return { ...notice('Local visual published. Neura displays the URL separately; give the user the normal text answer too.'),
          display: `Visual (paste this URL into your browser):\n${markdown ? `\n\`${url}\`` : url}` };
      } catch {
        fence();
        return notice('Local visual could not be saved. Continue with the normal text answer.');
      }
    },
  };
}
