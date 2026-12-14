"use client";

import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useHttp } from "@/hooks/useHttp";
import { ESTATE_API } from "@/constants/estate";
import { AppDispatch, RootState } from "@/store/redux";
import { authActions } from "@/store/redux/auth-slice";
import { OrganizationMarket } from "@/types/estate";
import { HttpMethod } from "@/utils/enum";

// The request in flight, so screens opening together share one.
let pending: Promise<void> | null = null;

// The organisation's market (regions, size units, title documents). Part B
// (11 December): read once per tab and kept in the store, not once per page
// (it changes only with the organisation's country or currency).
// Doc 10 §8: `initial` is the market the web server read with the screen;
// it is shown at once and kept in the store (from an effect: never a store
// update while rendering), so the browser doesn't read it. `waiting`: the
// web server's read is still on its way; don't read it meanwhile.
export const useMarket = (initial?: OrganizationMarket | null, waiting = false) => {
  const dispatch = useDispatch<AppDispatch>();
  const stored = useSelector((state: RootState) => state.auth.market);
  const market = stored ?? initial ?? null;
  const { sendHttpRequest, error } = useHttp();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (stored || waiting) return;
    if (initial) {
      dispatch(authActions.setMarket(initial));
      return;
    }
    if (pending) {
      // Another screen is reading it; look again when that ends.
      void pending.then(() => setAttempt((count) => count + 1));
      return;
    }
    pending = sendHttpRequest({
      requestConfig: { url: ESTATE_API.MARKET, method: HttpMethod.Get },
      successRes: (res) => dispatch(authActions.setMarket(res.data.data.market as OrganizationMarket)),
    }).finally(() => {
      pending = null;
    });
  }, [stored, initial, waiting, attempt, sendHttpRequest, dispatch]);

  return { market, error };
};
