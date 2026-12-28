import { useEffect, useState } from "react";
import { LaterPart } from "@/types/shared";

/** A part's scripts, asked for when it is first shown. With no network they can't come: `failed`, and `retry`. */
export const useOpenedLater = <P extends object>(part: LaterPart<P>) => {
  const [Part, setPart] = useState(() => part.ready());
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (Part) return;
    let current = true;
    part.load().then(
      (loaded) => current && setPart(() => loaded),
      () => current && setFailed(true)
    );
    return () => {
      current = false;
    };
  }, [part, Part, attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((count) => count + 1);
  };
  return { Part, failed, isRetrying: attempt > 0 && !failed, retry };
};
