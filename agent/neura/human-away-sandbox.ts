import { executeProcess } from "./process.ts";
import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { SECRET_PATH } from "./action-paths.ts";
import { redactSensitiveText } from "./redaction.ts";
import { PROOF_PYTHON, proofRuntimeArguments } from "./verification.ts";

export { HUMAN_AWAY_SANDBOX_TOOL, WORK_SANDBOX_TOOL } from "./capabilities.ts";
const MAX_OUTPUT_BYTES = 1024 * 1024;
const MAX_WORKSPACE_ENTRIES = 200_000;
// Host Git, editors and CI run what these hold, so a sandboxed command may read them but never change them.
const HOST_RUN_NAME = /^(?:\.git|\.github|\.husky|\.vscode)$/i;
// Dependency links resolve only inside the sandbox. Traverse real folders for secrets, but never follow links.
const LINKED_DEPENDENCY_PATH = /(?:^|\/)(?:node_modules|\.venv)\//;
export type WorkspaceScan = { links: string[]; hostRun: string[]; secrets: Array<{ path: string; directory: boolean }> };

type ProcessResult = { code: number; stdout: string; stderr: string; completed?: boolean };
type ProofTrust = {
  uvVersion: string;
  uvSha256: string;
  uvxSha256: string;
  python: { path: string; version: string; package: string; packageVersion: string; architecture: string; sha256: string };
  wheels: Record<string, string>;
};
export type ProofSandboxRuntime = { uv: string; uvx: string; python: string; wheelhouse: string; trust: ProofTrust };
export type ProofSandboxStatus = { ready: boolean; detail: string; action: string; runtime?: ProofSandboxRuntime };

function wslExecutable(): string {
  const root = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows";
  return path.join(root, "System32", "wsl.exe");
}

function hostEnvironment(): NodeJS.ProcessEnv {
  const root = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows";
  return {
    SystemRoot: root,
    WINDIR: root,
    PATH: path.join(root, "System32"),
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
  };
}

function distroArguments(): string[] {
  const distro = String(process.env.NEURA_WSL_DISTRO ?? "").trim();
  if (!distro) return ["--exec"];
  if (!/^[\w .-]{1,64}$/.test(distro)) throw new Error("NEURA_WSL_DISTRO contains unsupported characters.");
  return ["-d", distro, "--exec"];
}

function runWsl(args: string[], timeoutMs: number, signal?: AbortSignal, redact = true, input?: Buffer, startedMarker?: string): Promise<ProcessResult> {
  return runProcessInSandbox(wslExecutable(), [...distroArguments(), ...args], hostEnvironment(), timeoutMs, signal, redact, input, startedMarker);
}

async function runProcessInSandbox(file: string, args: string[], env: NodeJS.ProcessEnv, timeoutMs: number,
  signal?: AbortSignal, redact = true, input?: Buffer, startedMarker?: string): Promise<ProcessResult> {
  // execFile can start a process even when handed an already cancelled signal.
  signal?.throwIfAborted();
  const result = await executeProcess(file, args, {
    env, timeoutMs, maxBuffer: MAX_OUTPUT_BYTES, signal,
    // bwrap --args reads NUL-separated arguments. Close stdin for probes too.
    input: input ?? Buffer.alloc(0),
  });
  signal?.throwIfAborted();
  const frame = startedMarker && `${startedMarker}\n`;
  const started = !frame || result.stderr.includes(frame);
  const stderr = frame ? result.stderr.replace(frame, "") : result.stderr;
  // A cooperative exit after timeout can report zero. Neither that nor a missing
  // command-start marker can count as a successful run.
  const completed = started && result.completed;
  const code = result.exitCode ?? 1;
  return {
    completed,
    code: completed ? code : code || 1,
    stdout: redact ? redactSensitiveText(result.stdout, MAX_OUTPUT_BYTES) : result.stdout.slice(0, MAX_OUTPUT_BYTES),
    stderr: redact ? redactSensitiveText(stderr, MAX_OUTPUT_BYTES) : stderr.slice(0, MAX_OUTPUT_BYTES),
  };
}

function proofTrust(): ProofTrust | null {
  try {
    const contract = JSON.parse(fs.readFileSync(fileURLToPath(new URL("./runtime-contract.json", import.meta.url)), "utf8"));
    const trust = contract?.automaticExecutables?.proof;
    if (typeof trust?.uvVersion !== "string" || !/^\d+\.\d+\.\d+$/.test(trust.uvVersion)
        || !/^[a-f0-9]{64}$/.test(trust.uvSha256) || !/^[a-f0-9]{64}$/.test(trust.uvxSha256)
        || !safeWslPath(trust?.python?.path) || !/^\d+\.\d+\.\d+$/.test(trust?.python?.version)
        || !/^[a-z0-9][a-z0-9.+-]*$/.test(trust?.python?.package)
        || !/^[0-9A-Za-z.+:~-]+$/.test(trust?.python?.packageVersion)
        || !/^[a-z0-9]+$/.test(trust?.python?.architecture)
        || !/^[a-f0-9]{64}$/.test(trust?.python?.sha256)
        || !trust.wheels || typeof trust.wheels !== "object" || Array.isArray(trust.wheels)) return null;
    const wheels = Object.entries(trust.wheels);
    if (!wheels.length || wheels.some(([name, hash]) => !/^[A-Za-z0-9_.-]+\.whl$/.test(name) || !/^[a-f0-9]{64}$/.test(String(hash)))) return null;
    return { uvVersion: trust.uvVersion, uvSha256: trust.uvSha256, uvxSha256: trust.uvxSha256,
      python: { path: trust.python.path, version: trust.python.version, package: trust.python.package,
        packageVersion: trust.python.packageVersion, architecture: trust.python.architecture, sha256: trust.python.sha256 },
      wheels: Object.fromEntries(wheels) as Record<string, string> };
  } catch { return null; }
}

function safeWslPath(value: string): boolean {
  return /^\/(?!mnt\/)[A-Za-z0-9._/-]+$/.test(value) && !value.split("/").includes("..");
}

export function validateProofRuntimeInventory(output: string, uvDirectory: string, wheelhouse: string,
  trust: ProofTrust): ProofSandboxRuntime | null {
  const lines = output.trim().split(/\r?\n/);
  const expected = Object.entries(trust.wheels);
  if (lines.length !== 9 + expected.length || lines[0] !== path.posix.join(uvDirectory, "uv")
      || lines[1] !== path.posix.join(uvDirectory, "uvx") || lines[2] !== trust.python.path
      || lines[3] !== wheelhouse || lines[4] !== trust.uvSha256 || lines[5] !== trust.uvxSha256
      || lines[6] !== trust.python.sha256
      || lines[7] !== `${trust.python.package}\t${trust.python.packageVersion}\t${trust.python.architecture}`
      || lines[8 + expected.length] !== String(expected.length)) return null;
  for (let index = 0; index < expected.length; index++) {
    const [name, hash] = expected[index];
    if (lines[8 + index] !== `${name}\t${hash}`) return null;
  }
  return { uv: lines[0], uvx: lines[1], python: lines[2], wheelhouse: lines[3], trust };
}

export function validateProofRuntimeProbe(output: string, trust: ProofTrust): boolean {
  return output.trim() === `uvx ${trust.uvVersion}\n${trust.python.version}\nproof-ready`;
}

export async function inspectProofSandboxRuntime(signal?: AbortSignal, workspace?: string): Promise<ProofSandboxStatus> {
  signal?.throwIfAborted();
  const action = "configure the reviewed WSL uv, CPython 3.12.3, and proof wheelhouse";
  if (process.platform !== "win32") return { ready: false, detail: "proof sandbox requires Windows WSL2", action };
  const trust = proofTrust();
  const uvDirectory = String(process.env.NEURA_WSL_UV_DIR ?? "").trim();
  const wheelhouse = String(process.env.NEURA_WSL_PROOF_WHEELHOUSE ?? "").trim();
  if (!trust || !safeWslPath(uvDirectory) || !safeWslPath(wheelhouse)) {
    return { ready: false, detail: "trusted WSL proof paths are not configured", action };
  }
  const names = Object.keys(trust.wheels);
  const script = 'set -eu; uvdir=$(readlink -f -- "$1"); wheels=$(readlink -f -- "$2"); python=$(readlink -f -- "$3"); '
    + 'test -d "$uvdir" -a -d "$wheels" -a -f "$uvdir/uv" -a -x "$uvdir/uv" -a -f "$uvdir/uvx" -a -x "$uvdir/uvx" -a -f "$python" -a -x "$python" -a ! -L "$python"; '
    + 'printf "%s\\n%s\\n%s\\n%s\\n" "$uvdir/uv" "$uvdir/uvx" "$python" "$wheels"; '
    + 'sha256sum "$uvdir/uv" "$uvdir/uvx" "$python" | cut -d" " -f1; test -z "$(dpkg -V "$4")"; '
    + 'dpkg-query -W -f="\\${binary:Package}\\t\\${Version}\\t\\${Architecture}\\n" "$4"; shift 4; '
    + 'for name do test -f "$wheels/$name" -a ! -L "$wheels/$name"; printf "%s\\t" "$name"; sha256sum "$wheels/$name" | cut -d" " -f1; done; '
    + 'find "$wheels" -mindepth 1 -maxdepth 1 | wc -l';
  try {
    const result = await runWsl(["sh", "-c", script, "neura-proof", uvDirectory, wheelhouse, trust.python.path, trust.python.package, ...names], 15_000, signal, false);
    if (result.code !== 0) return { ready: false, detail: "trusted WSL proof files are unavailable", action };
    const runtime = validateProofRuntimeInventory(result.stdout, uvDirectory, wheelhouse, trust);
    if (!runtime) return { ready: false, detail: "WSL proof runtime integrity mismatch", action };
    if (workspace) {
      const scan = assertWorkspaceHasNoLinks(workspace);
      const wslWorkspace = await toWslPath(workspace, signal);
      const probe = `set -eu; uvx --version; ${PROOF_PYTHON} -I -S -c 'import sys; print(".".join(map(str, sys.version_info[:3])))'; uvx ${proofRuntimeArguments().join(" ")} proof-of-work --help >/dev/null; printf 'proof-ready\\n'`;
      const checked = await runBubblewrap(bubblewrapArguments(wslWorkspace, probe, runtime, scan), 30_000, signal);
      if (checked.code !== 0 || !validateProofRuntimeProbe(checked.stdout, trust)) {
        return { ready: false, detail: "sandbox proof runtime could not execute offline", action };
      }
    }
    return { ready: true, detail: `uvx ${trust.uvVersion} · Python ${trust.python.version} · ${names.length} verified wheels`, action: "", runtime };
  } catch {
    signal?.throwIfAborted();
    return { ready: false, detail: "WSL proof runtime probe failed", action };
  }
}

function scanWorkspace(workspace: string): WorkspaceScan {
  const root = fs.realpathSync(workspace);
  const scan: WorkspaceScan = { links: [], hostRun: [], secrets: [] };
  const pending = [root];
  let visited = 0;
  while (pending.length) {
    const directory = pending.pop()!;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (++visited > MAX_WORKSPACE_ENTRIES) throw new Error("Workspace link scan exceeded its safe entry limit.");
      const candidate = path.join(directory, entry.name);
      const stat = fs.lstatSync(candidate);
      const relative = path.relative(root, candidate).split(path.sep).join("/");
      const hostRun = HOST_RUN_NAME.test(entry.name);
      if (hostRun) scan.hostRun.push(relative);
      if (stat.isSymbolicLink()) {
        if (hostRun || !LINKED_DEPENDENCY_PATH.test(relative)) scan.links.push(relative);
        continue;
      }
      if (process.platform === "linux" && !stat.isFile() && !stat.isDirectory()) {
        throw new Error("Sandbox commands require regular files and directories. Remove sockets, devices and named pipes from the workspace.");
      }
      if (stat.isFile() && stat.nlink !== 1) throw new Error(`Human Away sandbox refused hardlinked workspace entry: ${relative}`);
      // A gitfile may point at an otherwise writable directory. Until that target is protected, refuse execution.
      if (entry.name.toLowerCase() === ".git" && !stat.isDirectory()) throw new Error("Sandbox commands do not support .git files (linked worktrees or separate Git directories). Use a standalone Git checkout with a .git directory. In T3 Code, add that checkout as a project and run Neura in Local mode.");
      if (SECRET_PATH.test(`/${relative}`)) scan.secrets.push({ path: relative, directory: stat.isDirectory() });
      else if (stat.isDirectory()) pending.push(candidate);
    }
  }
  return scan;
}

export function assertWorkspaceHasNoLinks(workspace: string): WorkspaceScan {
  const scan = scanWorkspace(workspace);
  if (scan.links.length) throw new Error(`Human Away sandbox refused linked workspace entry: ${scan.links[0]}`);
  return scan;
}

/** Remove new host-run paths independently of discovery limits; keep pre-existing protected paths intact. */
export function removeCreatedHostRunPaths(workspace: string, before: WorkspaceScan): { created: string[]; errors: string[] } {
  const known = new Set(before.hostRun);
  const masked = new Set(before.secrets.filter(entry => entry.directory).map(entry => entry.path));
  const created: string[] = [], errors: string[] = [];
  const pending = [workspace];
  // Cleanup cannot use the discovery budget: a command could exhaust it before any removal happened.
  while (pending.length) {
    const directory = pending.pop()!;
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(directory, { withFileTypes: true }); }
    catch { errors.push(path.relative(workspace, directory) || "."); continue; }
    for (const entry of entries) {
      const candidate = path.join(directory, entry.name);
      const relative = path.relative(workspace, candidate).split(path.sep).join("/");
      if (HOST_RUN_NAME.test(entry.name)) {
        if (!known.has(relative)) {
          try { fs.rmSync(candidate, { recursive: true, force: true }); created.push(relative); }
          catch { errors.push(relative); }
        }
        continue; // Existing controls were mounted read-only; new ones have been removed as a whole.
      }
      if (masked.has(relative)) continue; // Only directories masked before execution were protected from writes.
      try {
        const stat = fs.lstatSync(candidate);
        if (!stat.isSymbolicLink() && stat.isDirectory()) pending.push(candidate);
      } catch { errors.push(relative); }
    }
  }
  return { created, errors };
}

async function runScanned(workspace: string, scan: WorkspaceScan, command: string, timeoutMs: number, signal?: AbortSignal, proof?: ProofSandboxRuntime, readOnly = false): Promise<ProcessResult> {
  const native = process.platform === "linux" && !proof;
  const mount = native ? fs.realpathSync.native(workspace) : await toWslPath(workspace, signal);
  let cleanup: ReturnType<typeof removeCreatedHostRunPaths> = { created: [], errors: [] };
  let result: ProcessResult;
  const trackCommand = !proof;
  try {
    result = await runBubblewrap(bubblewrapArguments(mount, command, proof, scan, readOnly, native), timeoutMs, signal, trackCommand, native);
  } finally { if (!readOnly) cleanup = removeCreatedHostRunPaths(workspace, scan); }
  const warnings = [
    ...(cleanup.created.length ? [`Neura removed protected paths this command created: ${cleanup.created.join(", ")}`] : []),
    ...(cleanup.errors.length ? [`Protected-path cleanup incomplete at: ${cleanup.errors.join(", ")}. Do not run host tools until you inspect this workspace manually.`] : []),
  ];
  return warnings.length ? { ...result, ...(trackCommand ? { completed: false } : {}), code: result.code || 1, stderr: `${result.stderr}\n${warnings.join("\n")}\n` } : result;
}

async function toWslPath(workspace: string, signal?: AbortSignal): Promise<string> {
  // This value is a mount operand. Redaction is for display and can change which directory is mounted.
  const result = await runWsl(["wslpath", "-a", "-u", "--", fs.realpathSync(workspace)], 10_000, signal, false);
  const converted = result.stdout.trim();
  if (result.code !== 0 || !converted.startsWith("/") || converted.includes("\n")) {
    throw new Error("Human Away sandbox could not map the workspace into WSL2.");
  }
  return converted;
}

function runBubblewrap(args: string[], timeoutMs: number, signal?: AbortSignal, trackCommand = false, native = false): Promise<ProcessResult> {
  const boundary = args.indexOf("--");
  if (boundary < 0) throw new Error("Sandbox command boundary is missing.");
  const command = args.slice(boundary + 1);
  const marker = trackCommand ? `neura-start-${randomUUID()}` : undefined;
  // An exit code alone cannot distinguish a command result from a WSL or bubblewrap startup error.
  const tail = marker ? ["sh", "-c", 'printf "%s\\n" "$1" >&2 && shift && exec "$@"', "neura-work", marker, ...command] : command;
  // --args parses options only; bwrap requires the bounded command tail on its command line.
  const argv = ["--args", "0", "--", ...tail];
  const input = bubblewrapInput(args.slice(0, boundary));
  return native
    ? runProcessInSandbox(LINUX_BWRAP, argv, { PATH: "/usr/bin:/bin" }, timeoutMs, signal, true, input, marker)
    : runWsl(["bwrap", ...argv], timeoutMs, signal, true, input, marker);
}

/** Encode each bwrap option unchanged for --args 0; embedded separators must never become extra arguments. */
export function bubblewrapInput(args: string[]): Buffer {
  if (args.some(arg => arg.includes("\0"))) throw new Error("Sandbox arguments cannot contain NUL characters.");
  return Buffer.from(args.join("\0") + "\0", "utf8");
}

const LINUX_BWRAP = "/usr/bin/bwrap";
const linuxSystemDirs = ["/usr/bin", "/usr/lib", "/usr/share", "/bin", "/lib"];

function isolationArgs(native: boolean): string[] {
  return [
    "--unshare-all",
    ...(native ? ["--unshare-user", "--disable-userns"] : []),
    "--die-with-parent", "--new-session", "--cap-drop", "ALL", "--clearenv",
    ...(native ? [
      ...linuxSystemDirs.flatMap(dir => ["--ro-bind", dir, dir]),
      "--ro-bind-try", "/lib64", "/lib64", "--ro-bind-try", "/usr/lib64", "/usr/lib64",
      "--ro-bind-try", "/etc/ld.so.cache", "/etc/ld.so.cache",
    ] : ["/usr", "/bin", "/lib", "/lib64", "/etc"].flatMap(dir => ["--ro-bind", dir, dir])),
    "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp", "--dir", "/tmp/home",
  ];
}

export function bubblewrapArguments(mount: string, command: string, proof?: ProofSandboxRuntime, scan?: WorkspaceScan, readOnly = false, native = false): string[] {
  const verifiedCommand = proof
    ? `set -eu; printf '%s\\n' ${[
      `${proof.trust.uvSha256}  /tmp/neura-bin/uv`,
      `${proof.trust.uvxSha256}  /tmp/neura-bin/uvx`,
      `${proof.trust.python.sha256}  ${PROOF_PYTHON}`,
      ...Object.entries(proof.trust.wheels).map(([name, hash]) => `${hash}  /tmp/proof-wheels/${name}`),
    ].map((line) => `'${line}'`).join(" ")} | sha256sum -c - >/dev/null; mkdir -m 700 /tmp/uv-cache; export UV_CACHE_DIR=/tmp/uv-cache; exec sh -lc "$1"`
    : command;
  return [
    ...isolationArgs(native),
    ...(proof ? [
      "--dir", "/tmp/neura-bin",
      "--ro-bind", proof.uv, "/tmp/neura-bin/uv",
      "--ro-bind", proof.uvx, "/tmp/neura-bin/uvx",
      "--ro-bind", proof.python, PROOF_PYTHON,
      "--ro-bind", proof.wheelhouse, "/tmp/proof-wheels",
    ] : []),
    "--dir", "/workspace",
    readOnly ? "--ro-bind" : "--bind", mount, "/workspace",
    // Host Git runs hooks and config from .git outside this sandbox, so nothing in here may change them.
    "--ro-bind-try", `${mount}/.git`, "/workspace/.git",
    ...(scan?.hostRun ?? []).filter((entry) => entry !== ".git").flatMap((entry) => ["--ro-bind", `${mount}/${entry}`, `/workspace/${entry}`]),
    // Commands run model-written code, so secrets the read tool refuses read as empty here too.
    ...(scan?.secrets ?? []).flatMap((secret) => secret.directory ? ["--tmpfs", `/workspace/${secret.path}`] : ["--ro-bind", "/dev/null", `/workspace/${secret.path}`]),
    "--chdir", "/workspace",
    "--setenv", "HOME", "/tmp/home",
    "--setenv", "PATH", native ? "/usr/bin:/bin" : `${proof ? "/tmp/neura-bin:" : ""}/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin`,
    "--setenv", "LANG", "C.UTF-8",
    "--", "sh", native ? "-c" : "-lc", verifiedCommand, ...(proof ? ["neura-proof", command] : []),
  ];
}

export async function humanAwaySandboxAvailable(signal?: AbortSignal): Promise<boolean> {
  signal?.throwIfAborted();
  if (process.platform !== "win32" || !fs.existsSync(wslExecutable())) return false;
  try {
    const result = await runWsl(["sh", "-lc", "command -v bwrap >/dev/null 2>&1"], 10_000, signal);
    return result.code === 0;
  } catch {
    signal?.throwIfAborted();
    return false;
  }
}

export const workSandbox = process.platform === "linux" ? "Linux bubblewrap" :
  process.platform === "win32" ? "WSL2/bubblewrap" : null;

function linuxBubblewrapInstalled(): boolean {
  try {
    const stat = fs.lstatSync(LINUX_BWRAP);
    return stat.isFile() && stat.uid === 0 && !(stat.mode & 0o022) && Boolean(stat.mode & 0o111);
  } catch { return false; }
}

/** Probe isolation without mounting a user project or running any project command. */
export async function workSandboxStatus(): Promise<string> {
  if (process.platform === "win32") return "WSL2/bubblewrap required. Availability checked at command launch.";
  if (process.platform !== "linux") return "File tools only. No Work command sandbox on this platform.";
  if (!linuxBubblewrapInstalled()) return "Work commands disabled. Install the system bubblewrap package at /usr/bin/bwrap.";
  try {
    const probe = await runBubblewrap([...isolationArgs(true), "--", "/usr/bin/true"], 5000, undefined, true, true);
    if (probe.completed && probe.code === 0) return "Linux bubblewrap probe passed. Project tools run offline.";
  } catch { /* Report missing isolation without exposing environment details. */ }
  return "Work commands disabled. Check bubblewrap, user namespaces and distribution policy.";
}

/** Native Linux applies only to supervised Work. Proof and Human Away stay on their own paths. */
export async function runInWorkSandbox(workspace: string, command: string, timeoutMs = 120_000,
  signal?: AbortSignal, readOnly = false): Promise<ProcessResult> {
  if (process.platform === "win32") return runInHumanAwaySandbox(workspace, command, timeoutMs, signal, readOnly);
  signal?.throwIfAborted();
  if (process.platform !== "linux") throw new Error("Work commands unavailable on this platform. No host fallback.");
  if (!linuxBubblewrapInstalled()) throw new Error("Work requires system bubblewrap at /usr/bin/bwrap. No host fallback.");
  if (!command.trim()) throw new Error("Work sandbox command is empty.");
  const root = fs.realpathSync.native(workspace);
  // No alternate path to the workspace through a system bind.
  if (root === "/" || /^\/(?:usr|bin|lib|lib64|etc|proc|sys|dev)(?:\/|$)/.test(root)) throw new Error("Choose a project outside system directories.");
  const scan = assertWorkspaceHasNoLinks(root);
  return runScanned(root, scan, command, timeoutMs, signal, undefined, readOnly);
}

export async function runInHumanAwaySandbox(
  workspace: string,
  command: string,
  timeoutMs = 120_000,
  signal?: AbortSignal,
  readOnly = false,
): Promise<ProcessResult> {
  signal?.throwIfAborted();
  if (process.platform !== "win32") throw new Error("Human Away sandbox currently requires Windows with WSL2.");
  if (!command.trim()) throw new Error("Human Away sandbox command is empty.");
  if (!fs.statSync(workspace).isDirectory()) throw new Error("Human Away sandbox workspace is not a directory.");
  const scan = assertWorkspaceHasNoLinks(workspace);
  if (!await humanAwaySandboxAvailable(signal)) throw new Error("Human Away sandbox unavailable: install WSL2 and bubblewrap.");
  return runScanned(workspace, scan, command, timeoutMs, signal, undefined, readOnly);
}

export async function runProofInSandbox(
  workspace: string,
  command: string,
  timeoutMs = 120_000,
  signal?: AbortSignal,
): Promise<ProcessResult> {
  signal?.throwIfAborted();
  if (!command.trim()) throw new Error("Proof sandbox command is empty.");
  if (!fs.statSync(workspace).isDirectory()) throw new Error("Proof sandbox workspace is not a directory.");
  const scan = assertWorkspaceHasNoLinks(workspace);
  if (!await humanAwaySandboxAvailable(signal)) throw new Error("Proof sandbox unavailable: install WSL2 and bubblewrap.");
  const status = await inspectProofSandboxRuntime(signal);
  if (!status.runtime) throw new Error(status.detail);
  return runScanned(workspace, scan, command, timeoutMs, signal, status.runtime);
}
