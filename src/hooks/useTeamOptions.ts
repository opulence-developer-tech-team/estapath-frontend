"use client";

import { useEffect, useState } from "react";
import { useHttp } from "@/hooks/useHttp";
import { TEAM_API } from "@/constants/team";
import { TeamOption } from "@/types/buyer";
import { PublicUser } from "@/types/user";
import { fullName } from "@/utils/format";
import { HttpMethod, UserStatus } from "@/utils/enum";

// Active team members to assign buyers to (Owner/Admins only; `enabled`
// false skips the request for sales reps).
export const useTeamOptions = (enabled: boolean) => {
  const { sendHttpRequest, error } = useHttp();
  const [options, setOptions] = useState<TeamOption[] | null>(null);

  useEffect(() => {
    if (!enabled) return;
    sendHttpRequest({
      requestConfig: { url: TEAM_API.USERS, method: HttpMethod.Get },
      successRes: (res) =>
        setOptions(
          (res.data.data.users as PublicUser[])
            .filter((user) => user.status === UserStatus.Active)
            .map((user) => ({ value: user.id, label: fullName(user) }))
        ),
    });
  }, [enabled, sendHttpRequest]);

  return { options, error };
};
