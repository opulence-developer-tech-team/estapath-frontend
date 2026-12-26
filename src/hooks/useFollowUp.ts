"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { FOLLOW_UP_TIME, FOLLOW_UP_VALUE } from "@/constants/today";
import { todayContent } from "@/resources/today";
import { RootState } from "@/store/redux";
import { FollowUp, FollowUpInput, FollowUpState } from "@/types/today";
import { fromZonedInput, todayInZone } from "@/utils/format";
import { FollowUpChoice } from "@/utils/enum";

// The next follow-up beside a call or a no-show, already chosen by the
// server (15 §4.2), so one tap can save both. A date chosen by hand is due
// at 9:00 in the organisation's morning, like the suggested ones.
export const useFollowUp = (followUp: FollowUp): FollowUpState => {
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const first = followUp.chosen === FollowUpChoice.Set && followUp.suggested ? followUp.suggested.date : followUp.chosen === FollowUpChoice.Keep ? FOLLOW_UP_VALUE.Keep : FOLLOW_UP_VALUE.None;
  const [value, setValue] = useState<string>(first);
  const [words, setWords] = useState(followUp.suggested?.nextAction ?? followUp.current?.nextAction ?? "");
  const [picked, setPicked] = useState("");
  const [error, setError] = useState<string | null>(null);

  const read = (): FollowUpInput | null => {
    setError(null);
    if (value === FOLLOW_UP_VALUE.Keep) return { choice: FollowUpChoice.Keep };
    const seen = { nextAction: followUp.current?.nextAction ?? null, nextActionAt: followUp.current?.nextActionAt ?? null };
    if (value === FOLLOW_UP_VALUE.None) return { choice: FollowUpChoice.None, seen };
    const known = [followUp.suggested, ...followUp.days].find((day) => day?.date === value)?.at;
    const at = value === FOLLOW_UP_VALUE.Pick ? (picked >= todayInZone(timezone) ? fromZonedInput(`${picked}T${FOLLOW_UP_TIME}`, timezone) : null) : known;
    if (!at) {
      setError(todayContent.dateMissing);
      return null;
    }
    if (!words.trim()) {
      setError(todayContent.whatMissing);
      return null;
    }
    return { choice: FollowUpChoice.Set, nextAction: words.trim(), nextActionAt: at, seen };
  };

  return { followUp, value, words, picked, error, setValue, setWords, setPicked, read };
};
