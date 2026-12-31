import { useEffect, useState } from 'react';

import {
  isReducedWorkActive,
  REDUCED_POSITION_TICK_MS,
} from '../services/deviceTier';
import { secondsToMs } from '../utils/time';

export const usePlaybackPositionMs = (
  seekSeconds: number,
  isAdvancing: boolean,
) => {
  const [elapsed, setElapsed] = useState({ seekSeconds, ms: 0 });

  useEffect(() => {
    if (!isAdvancing) {
      return;
    }
    const startedAt = performance.now();
    // Synced lyrics only need line-level precision. On performance/power-save
    // devices a 4 Hz timer avoids 60 fps React renders while keeping the
    // highlight on time.
    if (isReducedWorkActive()) {
      const tick = () =>
        setElapsed({ seekSeconds, ms: performance.now() - startedAt });
      tick();
      const timer = window.setInterval(tick, REDUCED_POSITION_TICK_MS);
      return () => window.clearInterval(timer);
    }
    const tick = () => {
      setElapsed({ seekSeconds, ms: performance.now() - startedAt });
      frame = requestAnimationFrame(tick);
    };
    let frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seekSeconds, isAdvancing]);

  const elapsedMs =
    isAdvancing && elapsed.seekSeconds === seekSeconds ? elapsed.ms : 0;

  return secondsToMs(seekSeconds) + elapsedMs;
};
