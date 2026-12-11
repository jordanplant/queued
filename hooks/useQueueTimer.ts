import { useEffect, useState } from "react";

export const QUEUE_WARNING = "#FACC15"; // same yellow as the "Down" badge (yellow-400)
export const QUEUE_OVER = "#FF4D4D"; // same red as the un-favourite action

/**
 * Live elapsed time for a running queue timer.
 * Re-renders once a second; the value is always worked out from startedAt,
 * so it's correct after the app has been backgrounded or reloaded.
 */
export function useQueueTimer(
  startedAt: string | null,
  postedWait: number | null,
  nudgeAt: number | null = null,
) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!startedAt) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  const elapsedMs = startedAt
    ? Math.max(0, now - new Date(startedAt).getTime())
    : 0;
  const progress = postedWait ? elapsedMs / (postedWait * 60_000) : 0;
  const isDue = nudgeAt !== null && now >= nudgeAt;
  const elapsedMinutes = Math.floor(elapsedMs / 60_000);

  return { elapsedMs, elapsedMinutes, progress, isDue };
}

/** Accent under 80% of the posted wait, yellow from 80%, red once over. */
export function queueStatusColor(progress: number, baseColor: string): string {
  if (progress >= 1) return QUEUE_OVER;
  if (progress >= 0.8) return QUEUE_WARNING;
  return baseColor;
}

/** 754000 ms → "12:34", 3_754_000 ms → "1:02:34" */
export function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${minutes}:${pad(seconds)}`;
}
