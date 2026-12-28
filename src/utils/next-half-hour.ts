const pad = (n: number): string => String(n).padStart(2, "0");

/** The next :00 or :30 after `now`, in local time, as a `datetime-local` value. */
export function nextHalfHour(now: Date): string {
  const next = new Date(now);
  next.setMinutes(now.getMinutes() < 30 ? 30 : 60, 0, 0);
  const date = `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
  return `${date}T${pad(next.getHours())}:${pad(next.getMinutes())}`;
}
