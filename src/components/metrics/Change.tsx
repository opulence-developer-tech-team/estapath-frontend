"use client";

import { useSelector } from "react-redux";
import { RootState } from "@/store/redux";
import { metricsContent } from "@/resources/metrics";
import { ChangeProps } from "@/types/metrics";
import { changeWords, STANDING, TONE_TEXT, writeFigure } from "@/utils/metrics";

// "2 more than June". The words say it all; the arrow and the colour repeat it.
export default function Change({ metric, figure, unit, earlierName, monthName, currency }: ChangeProps) {
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  if (figure.wholeMonth !== undefined)
    return <span className="text-c14 text-c5b6b80">{(STANDING.includes(metric) ? metricsContent.endOfMonth : metricsContent.wholeMonth)(monthName ?? earlierName, writeFigure(figure.wholeMonth, unit, currency, locale))}</span>;
  const change = changeWords(metric, figure, unit, earlierName, currency, locale);
  if (!change) return null;
  return (
    <span className={`text-c14 ${TONE_TEXT[change.tone]}`}>
      {change.up !== null && <span aria-hidden>{change.up ? "↑" : "↓"} </span>}
      {change.text}
    </span>
  );
}
