import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
/** Page address details are only known in the browser. False for the first draw, so it matches what the server sent. */
export function useQueryReady(): boolean {
  const router = useRouter(), [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted && router.isReady;
}
