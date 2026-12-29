import { stripVTControlCharacters } from 'node:util';
import { LOGO_WIDTH, renderLogo } from './brand.ts';

export function terminalText(text: string): string {
  // Unicode line/paragraph separators become real newlines so words never merge; other controls are dropped.
  return stripVTControlCharacters(text).replace(/[\u2028\u2029]/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
}

type Tone = 'copper' | 'bone' | 'dim' | 'warning' | 'error' | 'code' | 'ok' | 'shell';
export type Mode = 'work' | 'learn' | 'yolo';
type ToolOutcome = 'returned' | 'failed' | 'blocked' | 'cancelled';
export type TerminalOptions = { isTTY?: boolean; columns?: number; env?: Record<string, string | undefined>; ascii?: boolean };

/** Slash commands shown by the live menu. Options with a second word (e.g. `answer TEXT`) need more input. */
export type SlashCommand = { name: string; args?: string; description: string; needsArg?: boolean; options?: [string, string][] };
export const SLASH_COMMANDS: SlashCommand[] = [
  { name: 'help', description: 'Show commands' },
  { name: 'status', description: 'Mode, model, workspace, history and last-turn usage' },
  { name: 'model', args: '[PROVIDER [MODEL [URL]]]', description: 'Browse a catalog or select a model explicitly', options: [
    ['openai-codex', 'ChatGPT subscription catalog'], ['openrouter', 'OpenRouter API catalog'], ['airouter', 'AIRouter.in API catalog']] },
  { name: 'mode', args: 'work|learn|yolo', description: 'Switch mode', needsArg: true, options: [
    ['work', 'Sandboxed tools with approvals (default)'], ['learn', 'Guided lessons'], ['yolo', 'No sandbox, no approvals; asks for a typed yes']] },
  { name: 'clear', description: 'Clear context and start a new chat (keeps saved chats)' },
  { name: 'new', description: 'Start a fresh conversation' },
  { name: 'sessions', description: 'List saved sessions for this workspace' },
  { name: 'resume', args: '[UUID]', description: 'Choose or resume a saved chat' },
  { name: 'reconcile', description: 'Acknowledge inspection of an interrupted task before continuing' },
  { name: 'smart', args: '[on|off]', description: 'Smart routing: suggest a fitting subscription model before each Work or YOLO task', options: [['on', 'Suggest a model for each new task'], ['off', 'Send tasks with the current model']] },
  { name: 'selflearn', args: '[on|off]', description: 'Show or switch self-learning; each mode keeps its own Obsidian vault', options: [['on', 'Learn into each mode vault'], ['off', 'Stop saving and recalling lessons']] },
  { name: 'thinking', args: '[on|off]', description: 'Show or hide provider reasoning summaries', options: [['on', 'Show summaries'], ['off', 'Hide summaries']] },
  { name: 'workflow', args: '[on|off]', description: 'Independent read-only review of Work changes', options: [['on', 'Review each change'], ['off', 'No automatic review']] },
  { name: 'subagent', args: '[ROLE TASK|list|wait NAME|message NAME TEXT|cancel NAME]', description: 'Delegate a Work task or manage subagents', options: [
    ['list', 'Show roles and named subagents'], ['scout TASK', 'Inspect the workspace'], ['reviewer TASK', 'Review the workspace'],
    ['worker TASK', 'Implement a supervised Work task'], ['wait NAME', 'Read a named result'],
    ['message NAME TEXT', 'Continue a named subagent'], ['cancel NAME', 'Cancel a named turn']] },
  { name: 'loop', args: 'DURATION TASK', description: 'Repeat a task in this Work terminal', needsArg: true },
  { name: 'schedule', args: '[list|cancel ID|in DURATION TASK|at TIMESTAMP TASK|every DURATION TASK]', description: 'Run a task later in this Work terminal', options: [
    ['list', 'List schedules'], ['cancel ID', 'Cancel by ID'], ['in DURATION TASK', 'Run after a delay'],
    ['at TIMESTAMP TASK', 'Run at an ISO timestamp'], ['every DURATION TASK', 'Repeat at an interval']] },
  { name: 'review', args: '[status]', description: 'Review changes since the session baseline', options: [['status', 'Is the last review still current?']] },
  { name: 'reviewer', args: '[PROVIDER MODEL [URL]|default]', description: 'Show or choose the independent reviewer', options: [['default', 'Follow the builder model']] },
  { name: 'verify', args: '[quick|full|status]', description: 'Manual verification in Work', options: [['quick', 'Detector-only check'], ['full', 'Full verification'], ['status', 'Check the last receipt']] },
  { name: 'learn', args: 'COMMAND', description: 'Lesson commands (Learn mode)', needsArg: true, options: [
    ['status', 'Lesson state'], ['path', 'Learning path'], ['board', 'Show the visual board URL'], ['accept-plan', 'Accept the proposed plan'], ['next', 'Next card'],
    ['answer TEXT', 'Answer the current exercise'], ['hint', 'Get a hint'], ['reveal', 'Reveal the answer'], ['explain', 'Explain again'],
    ['deeper', 'Go deeper'], ['example', 'Show an example'], ['save', 'Save progress'], ['saved', 'List saved progress'],
    ['resume FILE', 'Resume saved progress'], ['reset', 'Reset the lesson']] },
  { name: 'login', description: 'Sign in with a ChatGPT subscription' },
  { name: 'logout', description: 'Remove local subscription credentials' },
  { name: 'quit', description: 'Exit Neura' },
];
export type MenuItem = { value: string; label: string; hint: string; description: string; submit: boolean };
/** Slash-command options, or installed skills after `$`. Skills complete first so the user can add a task. */
export function commandMatches(line: string, skills: readonly { name: string; description: string }[] = []): MenuItem[] {
  const skill = line.startsWith('$') ? line.slice(1).normalize('NFKC').toLowerCase() : undefined;
  if (skill !== undefined && /^[\p{L}\p{M}\p{N}-]*$/u.test(skill)) return skills.filter(entry => entry.name.startsWith(skill)).map(entry => ({
    value: '$' + entry.name, label: '$' + entry.name, hint: 'TASK', description: entry.description, submit: false,
  }));
  const top = /^\/(\S*)$/.exec(line);
  if (top) {
    const typed = top[1].toLowerCase();
    return SLASH_COMMANDS.filter(command => command.name.startsWith(typed)).map(command => ({
      value: '/' + command.name, label: '/' + command.name, hint: command.args ?? '', description: command.description,
      submit: !command.needsArg }));
  }
  const sub = /^\/(\S+) (\S*)$/.exec(line);
  const command = sub && SLASH_COMMANDS.find(entry => entry.name === sub[1].toLowerCase());
  if (!sub || !command?.options) return [];
  return command.options.filter(([option]) => option.startsWith(sub[2].toLowerCase())).map(([option, description]) => {
    const [name, ...args] = option.split(' ');
    const hint = args.join(' ');
    return { value: `/${command.name} ${name}`, label: name, hint, description, submit: !hint };
  });
}
export type TerminalStatus = {
  runningSubagents?: number;
  mode: Mode; provider: string; model: string; workspace: string;
  history: 'on' | 'off' | 'save failed'; sessionState: 'new' | 'resumed'; sessionId?: string;
  thinking: boolean; messageCount: number; lastTurnUsage?: { inputTokens: number; outputTokens: number; contextTokens?: number };
  user?: string; branch?: string; contextWindow?: number;
  /** Smart routing layers over Work or YOLO. It never changes their permissions. */
  smart?: boolean;
};
const palette: Record<Tone, string> = {
  copper: '217;120;65', bone: '232;226;216', dim: '122;130;139', warning: '211;166;74', error: '223;107;99', code: '134;167;215', ok: '126;186;110', shell: '253;93;177',
};
const visible = (text: string) => cells(stripVTControlCharacters(text));
/** Labels cannot create extra status rows or inject terminal commands. */
export function terminalLabel(text: string): string {
  return terminalText(text.replace(/[\r\n\t]/g, ' ')).replace(/\s+/g, ' ').trim();
}
const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
function cells(text: string): number {
  let size = 0;
  for (const { segment } of graphemes.segment(text)) {
    const code = segment.codePointAt(0)!;
    if (/^[\p{Mark}\u200b-\u200f]+$/u.test(segment)) continue;
    const wide = /\p{Extended_Pictographic}/u.test(segment) || code >= 0x1100 &&
      (code <= 0x115f || code === 0x2329 || code === 0x232a || code >= 0x2e80 && code <= 0xa4cf ||
       code >= 0xac00 && code <= 0xd7a3 || code >= 0xf900 && code <= 0xfaff || code >= 0xfe10 && code <= 0xfe6f ||
       code >= 0xff00 && code <= 0xff60 || code >= 0xffe0 && code <= 0xffe6 || code >= 0x20000);
    size += wide ? 2 : 1;
  }
  return size;
}
function shortLabel(text: string, limit: number, ellipsis = '…'): string {
  if (limit <= 0) return '';
  const label = terminalLabel(text);
  if (cells(label) <= limit) return label;
  let result = '';
  let remaining = limit - 1;
  for (const { segment } of graphemes.segment(label)) {
    remaining -= cells(segment);
    if (remaining < 0) break;
    result += segment;
  }
  return result + ellipsis;
}
// Plain words, so the danger signal survives NO_COLOR and TERM=dumb.
const modeLabel = (mode: Mode) => mode === 'yolo' ? 'YOLO · DANGER' : mode === 'learn' ? 'Learn' : 'Work';
const reportedUsage = (usage: TerminalStatus['lastTurnUsage']) => usage &&
  Number.isSafeInteger(usage.inputTokens) && usage.inputTokens >= 0 &&
  Number.isSafeInteger(usage.outputTokens) && usage.outputTokens >= 0 ? usage : undefined;

/** Pure presentation. Only prose is wrapped; IDs, actions and structured output stay intact. */
export function createTerminalUI({ isTTY = false, columns = 80, env = {}, ascii = false }: TerminalOptions = {}) {
  const terminalColumns = Number.isFinite(columns) ? Math.floor(columns) : 80;
  const width = Math.max(20, terminalColumns);
  const rowWidth = Math.max(0, terminalColumns - 1);
  const color = isTTY && env.NO_COLOR === undefined && env.TERM !== 'dumb';
  const plainGlyphs = ascii || env.TERM === 'dumb';
  const separator = plainGlyphs ? ' - ' : ' · ';
  const ellipsis = plainGlyphs ? '.' : '…';
  const paint = (text: string, tone: Tone) => {
    const safe = terminalText(text);
    return color ? `\x1b[38;2;${palette[tone]}m${safe}\x1b[0m` : safe;
  };
  // Inline styles use specific SGR resets so they nest inside each other.
  const sgr = (text: string, on: string, off: string) => color ? `\x1b[${on}m${text}\x1b[${off}m` : text;
  const box = plainGlyphs ? { h: '-', v: '|', tl: '+', tm: '+', tr: '+', ml: '+', mm: '+', mr: '+', bl: '+', bm: '+', br: '+', bullet: '-', quote: '|' }
    : { h: '─', v: '│', tl: '┌', tm: '┬', tr: '┐', ml: '├', mm: '┼', mr: '┤', bl: '└', bm: '┴', br: '┘', bullet: '•', quote: '│' };
  function wrapStyled(text: string, first: string, rest: string): string[] {
    const lines: string[] = [];
    let line = first, empty = true;
    for (const word of text.split(' ')) {
      if (!word) continue;
      if (!empty && visible(line) + 1 + visible(word) > width) { lines.push(line); line = rest; empty = true; }
      line += (empty ? '' : ' ') + word; empty = false;
    }
    lines.push(line);
    return lines;
  }
  /** Inline Markdown: code spans are protected first, so their contents are never styled. Input is already sanitized. */
  function inline(text: string): string {
    const spans: string[] = [];
    let out = text.replace(/`([^`]+)`/g, (_, code: string) => { spans.push(code); return `\0${spans.length - 1}\0`; });
    out = out
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => sgr(label, '4', '24') + (url === label ? '' : sgr(` (${url})`, `38;2;${palette.dim}`, '39')))
      .replace(/\*\*(?=\S)([^\n]*?\S)\*\*|__(?=\S)([^\n]*?\S)__/g, (_, a?: string, b?: string) => sgr(a ?? b ?? '', '1', '22'))
      .replace(/~~(?=\S)([^\n]*?\S)~~/g, (_, struck: string) => sgr(struck, '9', '29'))
      .replace(/(^|[^\w*])\*(?=\S)([^*\n]*?\S)\*(?![\w*])/g, (_, lead: string, em: string) => lead + sgr(em, '3', '23'))
      .replace(/(^|[^\w])_(?=\S)([^_\n]*?\S)_(?!\w)/g, (_, lead: string, em: string) => lead + sgr(em, '3', '23'));
    return out.replace(/\0(\d+)\0/g, (_, index: string) => color ? sgr(spans[Number(index)], `38;2;${palette.code}`, '39') : '`' + spans[Number(index)] + '`');
  }
  function table(rows: string[]): string[] {
    const split = (row: string) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
    const parsed = rows.map(split);
    const fallback = () => rows.flatMap(row => wrapStyled(inline(row), '', ''));
    if (parsed.length < 2 || !parsed[1].every(cell => /^:?-+:?$/.test(cell))) return fallback();
    const header = parsed[0].map(inline);
    const body = parsed.slice(2).map(row => header.map((_, index) => inline(row[index] ?? '')));
    const align = parsed[1].map(cell => cell.endsWith(':') ? cell.startsWith(':') ? 'center' : 'right' : 'left');
    const sizes = header.map((cell, index) => Math.max(visible(cell), ...body.map(row => visible(row[index]))));
    if (sizes.reduce((sum, size) => sum + size + 3, 1) > width) {
      // ponytail: too wide for a grid, so each row becomes a labelled bullet that wraps.
      return body.flatMap(row => wrapStyled(row.map((cell, index) => `${sgr(stripVTControlCharacters(header[index]), '1', '22')}: ${cell}`).join(' · '),
        paint(box.bullet, 'copper') + ' ', '  '));
    }
    const pad = (cell: string, index: number) => {
      const gap = sizes[index] - visible(cell);
      return align[index] === 'right' ? ' '.repeat(gap) + cell : align[index] === 'center'
        ? ' '.repeat(Math.floor(gap / 2)) + cell + ' '.repeat(Math.ceil(gap / 2)) : cell + ' '.repeat(gap);
    };
    const rule = (left: string, middle: string, right: string) => paint(left + sizes.map(size => box.h.repeat(size + 2)).join(middle) + right, 'dim');
    const line = (row: string[], bold = false) => paint(box.v, 'dim') + row.map((cell, index) => ' ' + (bold ? sgr(pad(cell, index), '1', '22') : pad(cell, index)) + ' ').join(paint(box.v, 'dim')) + paint(box.v, 'dim');
    return [rule(box.tl, box.tm, box.tr), line(header, true), rule(box.ml, box.mm, box.mr), ...body.map(row => line(row)), rule(box.bl, box.bm, box.br)];
  }
  /**
   * Streaming Markdown for interactive answers. Complete lines render as they arrive; tables wait for their
   * last row. Code blocks keep their bytes (no wrapping or inline styling) so they stay copyable.
   */
  function markdownStream() {
    let pending = '';
    let fence: string | undefined;
    let rows: string[] = [];
    const endTable = () => { const out = rows.length ? table(rows) : []; rows = []; return out; };
    function block(line: string): string[] {
      const fenceMark = /^\s*(`{3,}|~{3,})\s*(\S*)/.exec(line);
      if (fence !== undefined) {
        if (fenceMark && fenceMark[1][0] === fence[0] && fenceMark[1].length >= fence.length && !fenceMark[2]) { fence = undefined; return [paint('  ' + box.bl + box.h, 'dim')]; }
        return [paint('  ' + box.v + ' ', 'dim') + paint(line, 'code')];
      }
      if (fenceMark) { fence = fenceMark[1]; return [paint('  ' + box.tl + box.h + (fenceMark[2] ? ' ' + fenceMark[2] : ''), 'dim')]; }
      if (/^\s*\|.*\|\s*$/.test(line)) { rows.push(line); return []; }
      const done = endTable();
      if (!line.trim()) return [...done, ''];
      const heading = /^\s{0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/.exec(line);
      if (heading) return [...done, ...wrapStyled(sgr(inline(heading[2]), heading[1].length <= 2 ? `1;38;2;${palette.copper}` : '1', '22;39'), '', '')];
      if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) return [...done, paint(box.h.repeat(Math.min(width, 48)), 'dim')];
      const quote = /^\s*>\s?(.*)$/.exec(line);
      if (quote) return [...done, ...wrapStyled(sgr(inline(quote[1]), '3', '23'), paint(box.quote, 'dim') + ' ', paint(box.quote, 'dim') + ' ')];
      const item = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/.exec(line);
      if (item) {
        const indent = ' '.repeat(Math.min(Math.floor(item[1].length / 2) * 2, 12));
        let marker = /\d/.test(item[2]) ? item[2] : box.bullet;
        let text = item[3];
        const task = /^\[([ xX])\]\s+(.*)$/.exec(text);
        if (task) { marker = task[1] === ' ' ? '[ ]' : '[x]'; text = task[2]; }
        return [...done, ...wrapStyled(inline(text), indent + paint(marker, 'copper') + ' ', indent + ' '.repeat(cells(marker) + 1))];
      }
      const lead = /^\s*/.exec(line)![0].slice(0, 12);
      return [...done, ...wrapStyled(inline(line.trim()), lead, lead)];
    }
    return {
      /** Returns rendered complete lines (each ending in a newline), or ''. */
      push(chunk: string): string {
        const parts = (pending + terminalText(chunk)).split('\n');
        pending = parts.pop()!;
        return parts.flatMap(block).map(line => line + '\n').join('');
      },
      /** Renders anything buffered, including an unterminated last line or table. */
      flush(): string {
        const last = pending; pending = '';
        return [...(last ? block(last) : []), ...endTable()].map(line => line + '\n').join('');
      },
    };
  }
  const spinner = plainGlyphs ? ['-', '\\', '|', '/'] : ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  function prose(text: string, indent = ''): string {
    const words = terminalText(text).split(/\s+/);
    const lines: string[] = [];
    let line = indent;
    for (const word of words) {
      if (line.length > indent.length && cells(line) + cells(word) + 1 > width) { lines.push(line); line = indent; }
      line += (line.length > indent.length ? ' ' : '') + word;
    }
    lines.push(line);
    return lines.join('\n');
  }
  function group(title: string, rows: [string, string][]): string {
    return paint(title, 'copper') + '\n' + rows.map(([command, description]) =>
      paint('  ' + command, 'bone') + '\n' + paint(prose(description, '    '), 'dim')).join('\n');
  }
  function help(options = false): string {
    const groups = [
      paint('Neura · development build', 'bone'),
      group('Work and Learn', [
        ['/mode work|learn', 'Choose Work or Learn.'],
        ['/mode yolo', 'After a typed yes: no sandbox, no approvals, network and full account access until /mode work or exit.'],
        ['/learn', 'Lesson commands: status, path, board, accept-plan, next, answer <text>, hint, reveal, save, saved, resume <file>, reset, explain, deeper, example.'],
        ['/verify [quick|full|status]', 'Manual verification in Work. Detector-only is never verified.'],
      ]),
      group('Review workflow', [
        ['/workflow [on|off]', 'Work reviews each change read-only (up to 3 rounds, must-fix findings auto-fixed) and ends with READY FOR YOUR APPROVAL, BLOCKED or Review skipped; a turn that changed nothing ends silently. It never commits, pushes or merges.'],
        ['/review [status]', 'Review all changes since the session baseline, or check whether the last review is still current.'],
        ['/reviewer PROVIDER MODEL [URL]', 'Choose a reviewer. Cross-family review requires distinct model families.'],
        ['/reviewer [default]', 'Show the reviewer, or reset it to follow the builder model (labelled same-family).'],
      ]),
      group('Schedules in Work', [
        ['/loop DURATION TASK', 'Repeat a task in this terminal. Minimum interval is 1m. Also available as /schedule every DURATION TASK.'],
        ['/schedule in DURATION TASK', 'Run once after a delay, such as 15m.'],
        ['/schedule at TIMESTAMP TASK', 'Run once at an ISO timestamp with a time zone.'],
        ['/schedule list · /schedule cancel ID', 'Inspect or cancel schedules. Schedules expire when you exit or change mode, model or conversation.'],
      ]),
      group('Models and sign-in', [
        ['/model [PROVIDER]', 'Browse openai-codex, openrouter or airouter. Enter cancels.'],
        ['/model PROVIDER MODEL [URL]', 'Select a model explicitly. OpenRouter and AIRouter use fixed endpoints.'],
        ['/login · /logout', 'Interactive ChatGPT subscription sign-in or local credential removal. API billing is never a fallback.'],
        ['/thinking [on|off]', 'Provider summaries only. Hidden internal reasoning is not available.'],
        ['/smart [on|off]', 'Smart routing over Work or YOLO with the ChatGPT subscription. Before each new task Neura suggests the lightest profiled model that fits, and you choose. It never sends, switches or approves anything by itself. Switching models starts a new chat.'],
      ]),
      group('Conversation', [
        ['/status', 'Mode, model, workspace, history, last-turn usage and the context window from the provider catalog.'],
        ['/clear · /new', 'Clear conversation context and start a new chat. Saved chats remain available; mode and model stay selected.'],
        ['/sessions · /resume [UUID]', 'List saved chats or choose one with Up and Down. After resume, Up and Down recall saved prompts.'],
        ['/selflearn [on|off]', 'Self-learning is on by default. Learn, Work and YOLO each save and recall lessons only in their own Obsidian vault, set in ~/.neura/<mode>-vault.json. A mode without a vault does not learn.'],
        ['/reconcile', 'After inspecting an interrupted task, acknowledge its effects before continuing. Replays nothing and cannot clear a crash lock.'],
        ['$ · $NAME TASK', 'List installed skills, or apply one to a task. Skills do not grant tools or permissions.'],
        ['Alt+V', 'Paste a PNG screenshot as [Image #N] (Ctrl+V too, if your terminal forwards it). Windows also accepts copied image files. The image goes with the next task, then leaves saved history.'],
        ['!COMMAND', `Run your own ${process.platform === 'win32' ? 'PowerShell' : 'bash'} command in the workspace, as you, with no sandbox or approval. Output is shown and added to the conversation. No interactive input; 10-minute limit.`],
        ['/help · /quit', 'Show help or exit (bare exit or quit also works). Press Ctrl+C three times within 2 seconds to cancel active work, or to exit at the input prompt. Fewer presses only show a reminder, so copying text is safe.'],
      ]),
    ];
    if (options) groups.splice(1, 0,
      paint('Usage: neura [task] [options]', 'bone'),
      group('Request options', [
        ['-p, --prompt TEXT', 'Run one request. Known commands run in the sandbox; others fail closed.'],
        ['--json', 'With --prompt only: write one JSON receipt to stdout and send normal output to stderr.'],
        ['--cwd PATH', 'Project directory. Bare interactive launch from ~ opens a scratch workspace.'],
        ['--mode work|learn', 'Start in Work (default) or Learn. Never persisted: a new process starts in Work.'],
        ['--yolo', 'Start in YOLO with no prompt: no sandbox, no approvals, network and full account access. The flag is your consent. Use only on repositories you trust.'],
        ...(width >= 46 ? [['--dangerously-bypass-approvals-and-sandbox', 'Same as --yolo.'] as [string, string]] : []),
        ['--smart', 'Start with Smart routing on. Interactive terminal only.'],
        ['--provider PROVIDER', 'openai-codex (default), local, openai, anthropic, openrouter or airouter.'],
        ['--model NAME · --base-url URL', 'Explicit model and endpoint. Subscription default comes from the catalog, never a guessed model.'],
      ]),
      group('History and diagnostics', [
        ['--resume UUID · --no-history', 'Resume Neura history, or disable conversation persistence.'],
        ['--no-thinking', 'Hide provider reasoning summaries.'],
        ['--check', 'Check source prerequisites without credentials or model calls.'],
        ['--ascii', 'Use the ASCII launch logo for limited terminal fonts.'],
        ['--reviewer-provider PROVIDER', 'Independent Work reviewer provider (env NEURA_REVIEWER_PROVIDER).'],
        ['--reviewer-model NAME', 'Reviewer model (env NEURA_REVIEWER_MODEL). Default: builder model, labelled same-family.'],
        ['--reviewer-base-url URL', 'Reviewer endpoint (env NEURA_REVIEWER_BASE_URL).'],
        ['-h, --help', 'Show options and commands.'],
      ]));
    groups.push(paint(prose('Development/testing only. Real account login remains a manual personal-use gate; distribution is not cleared.'), 'dim'));
    return groups.join('\n\n');
  }
  return {
    width, color, help, markdownStream,
    markdown(text: string) { const stream = markdownStream(); return (stream.push(text) + stream.flush()).replace(/\n$/, ''); },
    /** One erasable row: spinner, label, elapsed seconds and the cancel key. */
    activity(frame: number, seconds: number, label = 'Waiting for model') {
      if (rowWidth < 4) return '';
      const glyph = spinner[frame % spinner.length];
      return paint(glyph, 'copper') + ' ' + paint(shortLabel([label, `${seconds}s`, 'Ctrl+C x3 to cancel'].join(separator), rowWidth - 2, ellipsis), 'dim');
    },
    /** Rows drawn under the prompt. Each fits in width - 1 cells so the terminal never wraps one. */
    commandMenu(items: MenuItem[], selected: number, rows = 8): string[] {
      const start = Math.min(Math.max(0, selected - rows + 1), Math.max(0, items.length - rows));
      const shown = items.slice(start, start + rows);
      const labelWidth = Math.min(Math.max(...shown.map(item => cells(item.label + (item.hint ? ' ' + item.hint : '')))), Math.floor(width / 2));
      const lines = shown.map((item, index) => {
        const active = start + index === selected;
        const label = shortLabel(item.label + (item.hint ? ' ' + item.hint : ''), labelWidth);
        const room = width - 1 - 2 - labelWidth - 2;
        const description = room > 8 ? '  ' + shortLabel(item.description, room) : '';
        const pointer = active ? (plainGlyphs ? '>' : '›') : ' ';
        return paint(pointer + ' ', 'copper') + paint(label + ' '.repeat(labelWidth - cells(label)), active ? 'copper' : 'bone') + paint(description, active ? 'bone' : 'dim');
      });
      const more = items.length > rows ? `${start + 1}-${start + shown.length} of ${items.length} · ` : '';
      lines.push(paint('  ' + shortLabel(`${more}${plainGlyphs ? 'Up/Down' : '↑↓'} select · Tab complete · Enter run · Esc close`, width - 3), 'dim'));
      return lines;
    },
    /** The frame turns pink while the draft is a `!` shell command, like Claude Code's bash mode. */
    composer(prompt: string, shell = false) {
      const edge = box.h.repeat(Math.max(0, columns - 3));
      const tone = shell ? 'shell' : 'dim';
      const side = paint(box.v, tone);
      return {
        query: paint(box.tl + edge + box.tr, tone) + '\r\n' + side + ' ' + prompt,
        side,
        bottom: paint(box.bl + edge + box.br, tone),
      };
    },
    // Approved wordmark (src/brand.ts), copper fading to bone across its columns, with the version on its
    // baseline when it fits. ASCII for --ascii, TERM=dumb or narrow terminals; uncolored under NO_COLOR.
    wordmark(ascii = false, version = '') {
      const lines = renderLogo(columns, ascii || env.TERM === 'dumb');
      if (lines.length === 1) return lines[0];
      const [from, to] = [palette.copper, palette.bone].map(rgb => rgb.split(';').map(Number));
      const shade = (x: number) => from.map((value, i) => Math.round(value + (to[i] - value) * x / (LOGO_WIDTH - 1))).join(';');
      const rows = lines.map(line => color ? [...line].map((cell, x) => cell === ' ' ? cell : `\x1b[38;2;${shade(x)}m${cell}`).join('') + '\x1b[0m' : line);
      const label = terminalLabel(version);
      if (label && LOGO_WIDTH + 3 + cells(label) <= rowWidth) rows[rows.length - 1] += ' '.repeat(LOGO_WIDTH - lines[lines.length - 1].length + 3) + paint(label, 'dim');
      return rows.join('\n');
    },
    status(state: TerminalStatus) {
      const mode = modeLabel(state.mode) + (state.smart ? separator + 'Smart' : '');
      const available = Math.max(1, Math.min(width, columns) - 1);
      if (available <= mode.length + 3) return paint(shortLabel(mode, available), state.mode === 'yolo' ? 'error' : 'copper');
      const model = shortLabel(`${state.provider}/${state.model || '(not selected)'}`, available - mode.length - 3);
      return paint(mode, state.mode === 'yolo' ? 'error' : 'copper') + paint(' · ' + model, 'dim');
    },
    /** Two rows under the composer: user │ model │ ctx │ branch, then the mode. Low-priority fields drop first. */
    statusBar(state: TerminalStatus, shell = false): string[] {
      if (rowWidth < 12) return [];
      const sep = plainGlyphs ? ' | ' : ' │ ';
      const ctx = reportedUsage(state.lastTurnUsage)?.contextTokens;
      // Unary + drops trailing zeros: 500.0k reads 500k, 1.05M stays.
      const tokens = (n: number) => n < 1000 ? `${n}` : n < 999_950 ? `${+(n / 1000).toFixed(1)}k` : `${+(n / 1e6).toFixed(2)}M`;
      const window = state.contextWindow ? ` / ${tokens(state.contextWindow)}` : '';
      const fields: [string, Tone][] = [[`${state.provider}/${state.model || '(not selected)'}`, 'dim']];
      if (state.user) fields.unshift([terminalLabel(state.user), 'bone']);
      if (Number.isSafeInteger(ctx) && ctx! >= 0) fields.push([`ctx ${tokens(ctx!)}${window} tokens`, state.contextWindow && ctx! >= state.contextWindow * 0.9 ? 'warning' : 'ok']);
      else if (state.messageCount === 0) fields.push([window ? `ctx 0${window} tokens` : 'ctx empty', 'ok']);
      if (state.branch) fields.push([(plainGlyphs ? 'git ' : '⎇ ') + terminalLabel(state.branch), 'code']);
      const modelAt = () => fields.findIndex(([, tone]) => tone === 'dim');
      const budget = () => rowWidth - fields.reduce((sum, [text], index) => sum + (index === modelAt() ? 0 : cells(text)), 0) - sep.length * (fields.length - 1);
      // Drop branch, then user, then ctx until the model keeps at least 12 cells.
      for (const tone of ['code', 'bone', 'ok', 'warning'] as Tone[]) if (budget() < 12) { const at = fields.findIndex(([, t]) => t === tone); if (at >= 0) fields.splice(at, 1); }
      fields[modelAt()][0] = shortLabel(fields[modelAt()][0], budget(), ellipsis);
      const line = fields.map(([text, tone]) => paint(text, tone)).join(paint(sep, 'dim'));
      const pointer = plainGlyphs ? '>> ' : '›› ';
      // Plain words, so shell mode stays visible under NO_COLOR.
      if (shell) return [line, paint(shortLabel(pointer + ['! shell mode', 'runs as you, no sandbox', 'delete ! to exit'].join(separator), rowWidth, ellipsis), 'shell')];
      const mode = (state.mode === 'yolo' ? ['YOLO', 'DANGER', 'no sandbox, no approvals'].join(separator) : `${state.mode} mode`) +
        (state.smart ? `${separator}Smart routing` : '');
      const agents = state.runningSubagents
        ? `${separator} ${state.runningSubagents} ${state.runningSubagents === 1 ? 'subagent' : 'subagents'} running` : '';
      return [line, paint(shortLabel(pointer + mode + agents + ' (/mode to switch)', rowWidth, ellipsis), state.mode === 'yolo' ? 'error' : 'copper')];
    },
    statusDetails(state: TerminalStatus) {
      const usage = reportedUsage(state.lastTurnUsage);
      return paint('Neura status', 'bone') + '\n' + [
        `Mode: ${modeLabel(state.mode)}`, ...(state.mode === 'yolo' ? ['Sandbox: none · Approvals: none · Network: on'] : []), `Provider: ${state.provider}`,
        `Model: ${state.model || '(not selected)'}`, `Workspace: ${state.workspace}`,
        `Session: ${state.sessionState} ${state.sessionId || '(in memory)'}`, `History: ${state.history}`,
        `Thinking: ${state.thinking ? 'on' : 'off'}`, `Smart routing: ${state.smart ? 'on' : 'off'}`, `Conversation: ${state.messageCount} messages`,
        ...(state.runningSubagents ? [`Subagents running: ${state.runningSubagents}`] : []),
        ...(usage ? [`Last turn input tokens: ${usage.inputTokens}`, `Last turn output tokens: ${usage.outputTokens}`] : ['Last turn tokens: unavailable']),
        state.contextWindow
          ? `Context window: ${state.contextWindow} tokens` + (usage?.contextTokens != null ? `, ${Math.round(usage.contextTokens / state.contextWindow * 100)}% used` : '')
          : 'Context window: unknown',
      ].map(terminalLabel).join('\n') + '\n' + paint(prose('Development/testing only. Distribution is not cleared.'), 'dim');
    },
    prompt(mode: Mode) { return paint(`${mode} > `, mode === 'yolo' ? 'error' : 'copper'); },
    shellPrompt() { return paint('shell > ', 'shell'); },
    // Move whole metadata fields to their own line when space runs out. Never shorten values.
    metadata(entries: [string, string][]) {
      const lines: string[] = [];
      let line = '';
      for (const [label, value] of entries) {
        const field = terminalText(`${label}: ${value}`);
        if (line && line.length + field.length + 3 > width) { lines.push(line); line = ''; }
        line += (line ? ' · ' : '') + field;
      }
      if (line) lines.push(line);
      return lines.map(line => paint(line, 'dim')).join('\n');
    },
    boundary(kind: 'waiting' | 'reasoning' | 'answer') {
      const labels = { waiting: '[thinking] Waiting for model response...', reasoning: '[reasoning summary]', answer: '[answer]' };
      // One row only, so the transient waiting line can be erased with a single line clear.
      return paint(shortLabel(labels[kind], width - 1), kind === 'answer' ? 'bone' : 'dim');
    },
    tool(name: string, phase: ToolOutcome, elapsedMs?: number, detail?: string, reason?: string) {
      const label = { returned: 'Done', failed: 'Failed', blocked: 'Blocked', cancelled: 'Cancelled' }[phase];
      const tone = phase === 'failed' || phase === 'blocked' ? 'error' : phase === 'cancelled' ? 'warning' : 'dim';
      const fields = [label, terminalLabel(name)];
      if (elapsedMs !== undefined) fields.push(`${(elapsedMs / 1000).toFixed(1)}s`);
      if (detail) fields.push(detail);
      const row = paint(shortLabel(fields.join(separator), rowWidth, ellipsis), tone);
      // The reason gets its own row so a long command cannot push it off screen.
      return reason ? row + '\n' + paint('  ' + shortLabel(reason, rowWidth - 2, ellipsis), 'dim') : row;
    },
    /** One warning row, for footers that count their rows. */
    hint(text: string) { return paint(shortLabel(text, rowWidth, ellipsis), 'warning'); },
    approval(description: string) { return paint('[approval required]', 'warning') + '\n' + terminalText(description); },
    approvalPrompt() { return paint('Type yes to approve (default: no): ', 'warning'); },
    pickerPrompt() { return paint(width < 56 ? 'Model number or ID (Enter cancels): ' : 'Choose a number or listed model ID; Enter cancels: ', 'copper'); },
    modelChoice(id: string, index: number, flags: { catalogDefault?: boolean; current?: boolean } = {}) {
      return paint(`  ${index + 1}. ${id}${flags.catalogDefault ? ' (catalog default)' : ''}${flags.current ? ' (current)' : ''}`, flags.current ? 'copper' : 'bone');
    },
    /** A Smart routing decision. Labels are model IDs; the reason is fixed router text, never the prompt. */
    smartAdvice(advice: { title: string; reason: string; notes: string[]; choices: { label: string; recommended?: boolean; current?: boolean }[] }) {
      const rows = [paint('[smart] ' + terminalLabel(advice.title), 'copper'), paint(prose(terminalText(advice.reason)), 'bone')];
      for (const note of advice.notes) rows.push(paint(prose(terminalText(note)), 'warning'));
      advice.choices.forEach((choice, index) => rows.push(paint(`  ${index + 1}. ${terminalLabel(choice.label)}` +
        `${choice.recommended ? ' (suggested)' : ''}${choice.current ? ' (current)' : ''}`, choice.recommended ? 'copper' : 'bone')));
      return rows.join('\n');
    },
    /** A narrow terminal gets the short form, so the cancel key never falls off the row. */
    smartPrompt(hint: string, short = hint) {
      const text = cells(terminalLabel(hint)) + 2 <= rowWidth ? hint : short;
      // The label and its ': ' suffix together never exceed the row.
      return paint(rowWidth < 3 ? shortLabel(text, rowWidth, ellipsis) : shortLabel(text, rowWidth - 2, ellipsis) + ': ', 'copper');
    },
    feedback(text: string, kind: 'error' | 'warning' | 'cancelled' | 'info' = 'info') {
      const prefix = kind === 'error' ? 'Error: ' : kind === 'warning' ? 'Warning: ' : '';
      return paint(prose(prefix + text), kind === 'info' ? 'dim' : kind === 'cancelled' ? 'warning' : kind);
    },
    sessions(items: { id: string; updatedAt: string; title?: string }[]) {
      if (!items.length) return paint(prose('No saved sessions for this workspace. Use /new to start one.'), 'dim');
      return paint('Workspace sessions', 'bone') + '\n' + items.map(item =>
        terminalText(item.id) + (item.title ? '\n' + prose(terminalLabel(item.title)) : '') + '\n' +
        paint(`  Updated: ${terminalText(item.updatedAt)}`, 'dim')).join('\n') +
        '\n' + paint('Use /resume UUID to resume explicitly.', 'dim');
    },
  };
}
