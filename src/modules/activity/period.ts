/** Rolling windows measure elapsed time, independent of local midnight (D07). */
export function rollingPeriod(end: Date, days: 1 | 7) {
  const until = end.getTime();
  if (!Number.isFinite(until)) throw new RangeError("Invalid period end");
  return { start: new Date(until - days * 86_400_000), end: new Date(until) };
}
