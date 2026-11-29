/** Put authored lesson text in a Markdown block without interpreting it as markup. */
export function learnMarkdownText(text: string): string {
  return text.replace(/[\r\n\u2028\u2029]+/g, ' ').trim()
    .replace(/[\\`*_\[\]<>&#~|+=-]/g, '\\$&').replace(/^(\d+)([.)])(?=\s)/, '$1\\$2');
}
