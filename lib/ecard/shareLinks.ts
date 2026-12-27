/** Ready-to-send share addresses. Only the public card address and the owner's name are used. */
export const cardAddress = (card: { slug?: string | null; id?: string | null }): string => `https://tavvy.com/${encodeURIComponent(card.slug || card.id || '')}`;
export function shareTargets(url: string, message: string) {
  const text = encodeURIComponent(`${message} ${url}`);
  return { sms: `sms:?&body=${text}`, whatsapp: `https://wa.me/?text=${text}`, email: `mailto:?subject=${encodeURIComponent(message)}&body=${encodeURIComponent(url)}` };
}
