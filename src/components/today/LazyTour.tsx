"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { sheetLater } from "@/components/shared/sheetLater";
import { AUTH_API, ROUTES } from "@/constants/auth";
import { TODAY_QUERY } from "@/constants/today";
import { useHttp } from "@/hooks/useHttp";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { LaterTourProps } from "@/types/today";
import { PublicUser } from "@/types/user";
import { HttpMethod, Role } from "@/utils/enum";

// Its scripts, words and pictures come once Today is on the screen. If they
// can't, only somebody who asked for the tour is told.
const Tour = sheetLater<LaterTourProps>(() => import("@/components/today/TourSheet"), ({ asked }) => asked);

/** An invited sales rep's tour: by itself once, and from "Show me around". */
export default function LazyTour() {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const asked = useSearchParams().has(TODAY_QUERY.TOUR);
  const { sendHttpRequest } = useHttp();
  const [closed, setClosed] = useState(false);
  const waiting = Boolean(user?.tourWaiting) && !closed;
  if (user?.role !== Role.SalesRep || (!asked && !waiting)) return null;

  const close = () => {
    setClosed(true);
    // The same page, without asking for the tour again on a reload.
    if (asked) window.history.replaceState(null, "", ROUTES.TODAY);
    if (!user.tourWaiting) return;
    void sendHttpRequest({
      requestConfig: { url: AUTH_API.FIRST_STEPS, method: HttpMethod.Patch, body: { tourSeen: true } },
      successRes: (res) => dispatch(authActions.setUser((res.data.data as { user: PublicUser }).user)),
      // Not saved: it waits again the next time. Nothing to say here.
      errorRes: () => false,
    });
  };
  return <Tour asked={asked} onClose={close} />;
}
