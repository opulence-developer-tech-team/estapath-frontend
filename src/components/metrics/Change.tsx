"use client";

import { useSelector } from "react-redux";
import { RootState } from "@/store/redux";
import { ChangeProps } from "@/types/metrics";
import { changeWords, TONE_TEXT } from "@/utils/metrics";

// "2 more than June". The words say it all; the arrow and the colour repeat it.
export default function Change({ metric, figure, unit, earlierName, currency }: ChangeProps) {
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const change = changeWords(metric, figure, unit, earlierName, currency, locale);
  if (!change) return null;
  return (
    <span className={`text-c14 ${TONE_TEXT[change.tone]}`}>
      {change.up !== null && <span aria-hidden>{change.up ? "↑" : "↓"} </span>}
      {change.text}
    </span>
  );
}
