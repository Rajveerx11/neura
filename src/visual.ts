import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Type } from 'typebox';
import { learnPathInside, realLearnDirectory, writeLearnExclusive } from '../agent/neura/learn-files.ts';
import { OPENUI_FORMAT, OPENUI_MAX_SOURCE, renderOpenUIDocument } from '../agent/neura/openui.ts';
import type { ToolDefinition, ToolResult } from './runtime.ts';

export const VISUAL_TOOL = 'publish_visual';
const notice = (text: string): ToolResult => ({ content: [{ type: 'text', text }], modelOnly: true });
const description = `Publish an offline visual alongside your normal answer. Use when requested or when a multi-step trace, workflow, comparison, or measured chart would make the answer materially clearer. Skip for simple replies, code-only responses, and requests for text only. Use only facts already known; do not present guesses as results. Publish after relevant work and validation are complete. Do not call it just to announce that an edit was made. ${OPENUI_FORMAT}`;

export function visualTool(workspace: string, mode: 'work' | 'yolo', current: () => boolean, markdown: boolean): ToolDefinition {
  let used = false;
  return {
    name: VISUAL_TOOL, description,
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
        const temp = await realLearnDirectory(await fs.realpath(os.tmpdir()));
        if (learnPathInside(workspace, temp)) return notice('Visual storage must be outside the workspace. Continue in text.');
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
