"use client";

import { useEffect, useRef, useState } from "react";
import { useHttp } from "@/hooks/useHttp";
import { TEAM_API } from "@/constants/team";
import { TeamOption } from "@/types/buyer";
import { PublicUser } from "@/types/user";
import { fullName } from "@/utils/format";
import { HttpMethod, UserStatus } from "@/utils/enum";

// Active team members to assign buyers to (Owner/Admins only; `enabled`
// false skips the request for sales reps).
// Doc 10 §8: `initial` is the team the web server read with the page, used
// on this mount's first render only.
const toOptions = (users: PublicUser[]) => users.filter((user) => user.status === UserStatus.Active).map((user) => ({ value: user.id, label: fullName(user) }));

export const useTeamOptions = (enabled: boolean, initial?: PublicUser[] | null) => {
  const { sendHttpRequest, error } = useHttp();
  const [options, setOptions] = useState<TeamOption[] | null>(initial ? toOptions(initial) : null);
  const fromServer = useRef(Boolean(initial));

  useEffect(() => {
    if (!enabled) return;
    if (fromServer.current) {
      fromServer.current = false;
      return;
    }
    sendHttpRequest({
      requestConfig: { url: TEAM_API.USERS, method: HttpMethod.Get },
      successRes: (res) => setOptions(toOptions(res.data.data.users as PublicUser[])),
    });
  }, [enabled, sendHttpRequest]);

  return { options, error };
};
