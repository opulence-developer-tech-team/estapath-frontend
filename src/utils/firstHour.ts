import { FirstHour } from "@/types/user";

// "4 min", "2 h 5 min", "3 days 4 h": the two largest parts.
export const timeBetween = (from: string, to: string) => {
  const minutes = Math.round((Date.parse(to) - Date.parse(from)) / 60_000);
  const [days, hours, rest] = [Math.floor(minutes / 1_440), Math.floor((minutes % 1_440) / 60), minutes % 60];
  if (days) return [`${days} ${days === 1 ? "day" : "days"}`, hours && `${hours} h`].filter(Boolean).join(" ");
  if (hours) return [`${hours} h`, rest && `${rest} min`].filter(Boolean).join(" ");
  return minutes < 1 ? "Less than a minute" : `${minutes} min`;
};

/** What was done, in the order it was done; then what wasn't. */
export const inOrder = (moments: FirstHour["moments"]) => [
  ...moments.filter(({ at }) => at).sort((a, b) => Date.parse(a.at!) - Date.parse(b.at!)),
  ...moments.filter(({ at }) => !at),
];
