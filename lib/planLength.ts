/** Minutes as a plain phrase key for copy(). */
export function planLength(minutes: number | null | undefined): string {
  if (!minutes) return '';
  return minutes <= 180 ? 'A couple of hours' : minutes <= 360 ? 'Half a day' : minutes <= 1440 ? 'A full day' : 'A weekend';
}
