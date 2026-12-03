import { createHash } from 'node:crypto';
import { createStreamingParser, isElementNode, type ElementNode } from '@openuidev/lang-core';
import { z } from 'zod';
import { PALETTE } from './palette.ts';
import { redactSensitiveText } from './redaction.ts';

export const OPENUI_MAX_SOURCE = 4096;
const title = z.string().trim().min(1).max(120);
const line = z.string().trim().min(1).max(240);
const number = z.number().int().min(-99).max(999);
const schemas = {
  Stack: z.strictObject({ title, items: z.array(z.unknown()).min(1).max(4) }),
  Steps: z.strictObject({ title, items: z.array(line).min(2).max(8) }),
  Table: z.strictObject({ title, columns: z.array(title).min(2).max(5), rows: z.array(z.array(line).min(2).max(5)).min(1).max(12) }),
  BarChart: z.strictObject({ title, labels: z.array(title).min(2).max(8), values: z.array(z.number().min(0).max(1e9)).min(2).max(8) }),
  SearchTrace: z.strictObject({ values: z.array(number).min(2).max(9), target: number }),
};
const library = { $defs: Object.fromEntries(Object.entries(schemas).map(([name, schema]) => {
  const { properties, required } = z.toJSONSchema(schema);
  return [name, { properties, required }];
})) };
export const OPENUI_FORMAT = `Use OpenUI Lang with a root assignment, for example root = Steps("Request flow", ["Validate input", "Fetch records"]). Available components: Steps(title, items), Table(title, columns, rows) with string cells, BarChart(title, labels, nonnegative values) with matching arrays and units in the title, SearchTrace(sorted unique integers, target), and Stack(title, [components]) with at most four non-Stack children. For example root = SearchTrace([2, 4, 7, 9, 11, 13, 17], 11). Use literal data only. No fences, actions, queries, mutations, bindings, private data, or invented measurements.`;
export const htmlText = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const label = (value: string) => htmlText(redactSensitiveText(value));
type HeadingLevel = 2 | 3 | 4;
const heading = (level: HeadingLevel, name: string, body: string) => `<section class="oui-card"><h${level}>${label(name)}</h${level}>${body}</section>`;

function trace(level: HeadingLevel, values: number[], target: number): string {
  let lo = 0, hi = values.length - 1;
  const panels: string[] = [];
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const value = values[mid];
    const found = value === target;
    const nextLo = value < target ? mid + 1 : lo;
    const nextHi = value > target ? mid - 1 : hi;
    const symbol = value < target ? '&lt;' : '&gt;';
    const comparison = `${value} ${found ? '=' : symbol} ${target}`;
    const decision = found ? `Found ${target} at index ${mid}.` : `Discard ${value} and everything to its ${value < target ? 'left' : 'right'}.`;
    const range = nextLo === nextHi ? `index ${nextLo}` : `indices ${nextLo} to ${nextHi}`;
    let next = `Next search range: ${range}.`;
    if (found) next = 'Stop when the midpoint equals the target.';
    else if (nextLo > nextHi) next = 'The range is empty. No match.';
    const cells = values.map((n, i) => {
      let state = i < lo || i > hi ? 'discarded' : 'in range';
      if (i === mid) state = found ? 'found' : 'midpoint';
      return `<li data-state="${state}"><span class="oui-index" aria-hidden="true">${i}</span><span class="oui-cell" aria-hidden="true">${n}</span><span class="oui-sr">Index ${i}, value ${n}, ${state}</span></li>`;
    }).join('');
    panels.push(`<div data-oui-panel${panels.length ? ' hidden' : ''}><ul class="oui-cells" aria-label="Array values by index">${cells}</ul><p class="oui-decision"><code>${comparison}</code> <strong>${decision}</strong><small>${next}</small></p></div>`);
    if (found) break;
    lo = nextLo; hi = nextHi;
  }
  return heading(level, `Search for ${target}`, `<div data-oui-trace>${panels.join('')}<div class="oui-controls"><button type="button" data-oui-prev disabled>Previous</button><p data-oui-status role="status">Step 1 of ${panels.length}</p><button type="button" class="primary" data-oui-next${panels.length === 1 ? ' disabled' : ''}>Next step</button></div></div>`);
}

function renderNode(node: ElementNode, level: HeadingLevel, top = true): string | null {
  if (node.partial || node.hasDynamicProps !== false) return null;
  switch (node.typeName) {
    case 'Stack': {
      const parsed = schemas.Stack.safeParse(node.props);
      if (!top || !parsed.success) return null;
      const children = parsed.data.items.map(child => isElementNode(child) ? renderNode(child, level === 2 ? 3 : 4, false) : null);
      return children.some(child => child === null) ? null : heading(level, parsed.data.title, children.join(''));
    }
    case 'Steps': {
      const parsed = schemas.Steps.safeParse(node.props);
      return parsed.success ? heading(level, parsed.data.title, `<ol class="oui-steps">${parsed.data.items.map(item => `<li>${label(item)}</li>`).join('')}</ol>`) : null;
    }
    case 'Table': {
      const parsed = schemas.Table.safeParse(node.props);
      if (!parsed.success || parsed.data.rows.some(row => row.length !== parsed.data.columns.length)) return null;
      const cols = parsed.data.columns.map(column => `<th scope="col">${label(column)}</th>`).join('');
      const rows = parsed.data.rows.map(row => `<tr>${row.map(cell => `<td>${label(cell)}</td>`).join('')}</tr>`).join('');
      return heading(level, parsed.data.title, `<div class="oui-table" tabindex="0" role="region" aria-label="${label(parsed.data.title)}"><table aria-label="${label(parsed.data.title)}"><thead><tr>${cols}</tr></thead><tbody>${rows}</tbody></table></div>`);
    }
    case 'BarChart': {
      const parsed = schemas.BarChart.safeParse(node.props);
      if (!parsed.success || parsed.data.labels.length !== parsed.data.values.length) return null;
      const max = Math.max(1, ...parsed.data.values);
      return heading(level, parsed.data.title, `<ul class="oui-bars">${parsed.data.labels.map((item, i) => `<li><span>${label(item)}</span><meter aria-hidden="true" min="0" max="${max}" value="${parsed.data.values[i]}"></meter><strong>${parsed.data.values[i]}</strong></li>`).join('')}</ul>`);
    }
    case 'SearchTrace': {
      const parsed = schemas.SearchTrace.safeParse(node.props);
      if (!parsed.success || parsed.data.values.some((value, i, values) => i > 0 && value <= values[i - 1])) return null;
      return trace(level, parsed.data.values, parsed.data.target);
    }
    default: return null;
  }
}

/** Parse one completed, bounded program. No evaluator, action handler or tool provider. */
export function renderOpenUI(source: unknown, level: 2 | 3 = 3): string | null {
  if (typeof source !== 'string' || Buffer.byteLength(source) > OPENUI_MAX_SOURCE || !/^\s*root\s*=/.test(source) || redactSensitiveText(source) !== source) return null;
  // The pinned package's streaming parser does not call its runtime telemetry hooks.
  try {
    const p = createStreamingParser(library, 'root').set(source, true);
    if (!p.root || p.root.statementId !== 'root' || p.rootExpression || p.meta.incomplete || p.meta.errors.length || p.meta.unresolved.length || p.meta.orphaned.length || p.meta.statementCount > 5 || p.queryStatements.length || p.mutationStatements.length || Object.keys(p.stateDeclarations).length) return null;
    return renderNode(p.root, level);
  } catch { return null; } // A broken visual must never block the lesson or answer.
}

const CSS = `
.oui-card{background:var(--canvas);border:1px solid var(--border);border-radius:12px;padding:18px;margin:0 0 16px;min-width:0;overflow-wrap:anywhere}.oui-card .oui-card:last-child,.oui-card ol:last-child,.oui-card ul:last-child{margin-bottom:0}.oui-card :is(h2,h3,h4){margin:0 0 12px;font-size:1.16em}.oui-steps{padding-left:1.5em}.oui-steps li+li{margin-top:.4em}.oui-table{overflow:auto}.oui-table table{width:100%;border-collapse:collapse}.oui-table th,.oui-table td{text-align:left;border-bottom:1px solid var(--border);padding:8px;white-space:normal}.oui-table th{color:var(--info)}.oui-bars,.oui-cells{list-style:none;padding:0}.oui-bars li{display:grid;grid-template-columns:minmax(0,1fr) minmax(3rem,2fr) auto;align-items:center;gap:10px;margin:8px 0}.oui-bars meter{width:100%;height:18px}.oui-cells{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin:8px 0 14px}.oui-index,.oui-cell{display:grid;place-items:center;font-family:ui-monospace,monospace}.oui-index{color:var(--muted);font-size:11px}.oui-cell{min-height:42px;border:1px solid var(--border);border-radius:6px;background:var(--raised);font-weight:700}.oui-cells [data-state=midpoint] .oui-cell{background:#20467c;border-color:var(--focus)}.oui-cells [data-state=found] .oui-cell{background:#174234;border-color:#5cd99c}.oui-cells [data-state=discarded] .oui-cell{color:#8894a8;background:var(--canvas);text-decoration:line-through}.oui-decision{background:var(--raised);padding:10px;border-radius:6px}.oui-decision code{color:var(--info);white-space:nowrap}.oui-decision small{display:block;color:var(--muted)}.oui-controls{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}.oui-controls p{margin:0;color:var(--muted)}.oui-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}[data-oui-panel][hidden]{display:none}@media(max-width:480px){.oui-card{padding:10px}.oui-cells{gap:2px}.oui-cell{font-size:12px}.oui-controls button{padding:6px 8px}}
`;
const SCRIPT = `(() => {
  for (const trace of document.querySelectorAll('[data-oui-trace]')) {
    const panels = [...trace.querySelectorAll('[data-oui-panel]')];
    const prev = trace.querySelector('[data-oui-prev]');
    const next = trace.querySelector('[data-oui-next]');
    const status = trace.querySelector('[data-oui-status]');
    let step = 0;
    function move(delta) {
      const target = step + delta;
      if (target < 0 || target >= panels.length) return;
      panels[step].hidden = true;
      step = target;
      panels[step].hidden = false;
      prev.disabled = step === 0;
      next.disabled = step === panels.length - 1;
      status.textContent = 'Step ' + (step + 1) + ' of ' + panels.length;
      const decision = document.createElement('span');
      decision.className = 'oui-sr';
      decision.textContent = '. ' + panels[step].querySelector('strong').textContent;
      status.append(decision);
      if (delta > 0 && next.disabled) prev.focus();
      if (delta < 0 && prev.disabled) next.focus();
    }
    prev.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
  }
})();`;
const hash = (value: string) => `'sha256-${createHash('sha256').update(value).digest('base64')}'`;
export const OPENUI_STYLE = { value: CSS, hash: hash(CSS) };
export const OPENUI_SCRIPT = { value: SCRIPT, hash: hash(SCRIPT) };
const documentStyle = `:root{color-scheme:dark;--canvas:${PALETTE.canvas};--raised:${PALETTE.raised};--focus:${PALETTE.focus};--border:${PALETTE.border};--muted:${PALETTE.muted};--info:${PALETTE.info}}*{box-sizing:border-box}body{margin:0;background:${PALETTE.surface};color:${PALETTE.text};font:16px/1.55 system-ui,sans-serif}main{max-width:880px;margin:auto;padding:clamp(16px,4vw,40px)}h1{margin:0 0 1em;font-size:clamp(24px,5vw,36px)}.oui-brand{color:var(--focus);font:700 13px ui-monospace,monospace;letter-spacing:.12em}button{background:var(--raised);color:inherit;border:1px solid var(--border);border-radius:8px;cursor:pointer;min-height:44px;padding:8px 14px;font:inherit}button.primary{background:${PALETTE.accent};color:#080a0f;font-weight:700}button:disabled{opacity:.6;cursor:default}:focus-visible{outline:3px solid var(--focus);outline-offset:2px}${CSS}`;
const documentStyleHash = hash(documentStyle);
export function renderOpenUIDocument(source: unknown, mode: 'work' | 'yolo'): string | null {
  const visual = renderOpenUI(source, 2);
  if (!visual) return null;
  const name = mode === 'work' ? 'Work' : 'YOLO';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${OPENUI_SCRIPT.hash}; style-src ${documentStyleHash}; base-uri 'none'; form-action 'none'"><title>Neura ${name} visual</title><style>${documentStyle}</style></head><body><main><p class="oui-brand">NEURA / ${name.toUpperCase()}</p><h1>Visual summary</h1>${visual}<p>Local snapshot. This visual cannot run tools or change your project.</p></main><script>${SCRIPT}</script></body></html>`;
}
