import "server-only";
import { headers } from "next/headers";
import appConfig from "@/lib/config";
import { AUTH_API } from "@/constants/auth";
import { keepOffer, offerFor } from "@/utils/googleSignIn";
import { CallerAgent } from "@/utils/serverEnum";

const KEEP_MS = 60_000;
const WAIT_MS = 800;

// Read on the web server, so the button is in the page from the start and
// nothing moves. No cookie goes with it: the answer is the same for everybody.
const offered = keepOffer(async () => {
  const res = await fetch(`${appConfig.apiInternalUrl}/api/v1${AUTH_API.GOOGLE}`, {
    headers: { Accept: "application/json", "User-Agent": CallerAgent.WebServer },
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(WAIT_MS),
  });
  if (res.status !== 200) throw new Error("no answer");
  return ((await res.json()) as { data?: { offered?: unknown } }).data?.offered === true;
}, KEEP_MS);

export const googleOffer = async () => offerFor(await offered(), (await headers()).get("user-agent"));
