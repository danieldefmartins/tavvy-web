/** Forms from other services. They are always framed, so their code never runs as part of a Tavvy page. */
export function safeEmbedUrl(value: unknown): string {
  try { const url = new URL(String(value || '').trim()); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; } catch { return ''; }
}
export interface FramedForm { src?: string; srcDoc?: string }
/** Uses the address inside the pasted code when there is one; anything else runs in a sealed frame of its own. */
export function framePastedForm(code: unknown): FramedForm | null {
  const text = typeof code === 'string' ? code.trim() : '';
  if (!text) return null;
  const src = safeEmbedUrl(text.match(/<iframe\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g, '&')) || safeEmbedUrl(text);
  return src ? { src } : { srcDoc: text };
}
