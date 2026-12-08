/** AIの返事からJSONを取り出す。```json のコードブロックか、最初の { から最後の } までを読む。 */
export function extractJson<T = unknown>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates: string[] = [];
  if (fenced && fenced[1]) candidates.push(fenced[1]);
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end > start) candidates.push(text.slice(start, end + 1));
  for (const c of candidates) {
    try {
      return JSON.parse(c) as T;
    } catch {
      // 次の候補を試す
    }
  }
  throw new Error('AIの返事からJSONを取り出せませんでした');
}

/** AIの返事からHTMLを取り出す。```html のコードブロックか、HTMLそのものを読む。 */
export function extractHtml(text: string): string | null {
  const fenced = text.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1] && /<[a-z!]/i.test(fenced[1])) return fenced[1].trim();
  if (/<(html|body|!doctype)/i.test(text)) return text.trim();
  return null;
}

export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map(v => v.trim());
}
