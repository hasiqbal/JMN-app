import { useEffect, useRef } from 'react';

/** Calls back at once and then just after each second turns, for as long as `active` is true. */
export function useEverySecond(active: boolean, onSecond: (now: number) => void) {
  const latest = useRef(onSecond);
  useEffect(() => { latest.current = onSecond; });
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    const run = () => {
      const now = Date.now();
      latest.current(now);
      // Aimed at the real clock each time, so it can never drift.
      timer = setTimeout(run, 1000 - (now % 1000) + 5);
    };
    run();
    return () => clearTimeout(timer);
  }, [active]);
}
