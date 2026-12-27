/** The chat hook's errors in plain words. Keep the website and iPhone copies the same. */
export const chatProblem = (error: string) => /disconnect/i.test(error) ? 'Live updates stopped. Refresh to see new messages.' : /not confirmed/i.test(error) ? 'We are not sure that message was sent. Refresh before you try again.' : /session|sign in/i.test(error) ? 'Please sign in again.' : 'We could not load this. Check your internet and try again.';
/** Today: the time. This year: the day. Older: day and year. */
export function shortWhen(value: string | undefined, locale: string): string {
  const date = new Date(value || ''), now = new Date(); if (!Number.isFinite(date.getTime())) return '';
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  return date.toLocaleDateString(locale, date.getFullYear() === now.getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}
