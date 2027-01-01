import { KeptOffer } from "@/types/googleSignIn";
import { GoogleOffer } from "@/utils/enum";

// Browsers that live inside another app. Google refuses to sign anybody in
// there, so the button would be a dead end. "; wv)" is every Android one.
const IN_APP = /; wv\)|FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|Twitter for|BytedanceWebview|musical_ly|\bLine\//i;

export const isInAppBrowser = (userAgent: string | null | undefined) => IN_APP.test(userAgent ?? "");

export const offerFor = (offered: boolean, userAgent: string | null | undefined) =>
  !offered ? GoogleOffer.None : isInAppBrowser(userAgent) ? GoogleOffer.OpenInBrowser : GoogleOffer.Button;

// The API's answer, kept for a while so signing in never waits for it: an old
// answer is used at once and read again behind it. Only the first page after
// the web server starts waits, and only as long as `read` does. Not answered:
// no button, and asked again the next time.
export const keepOffer = (read: () => Promise<boolean>, keepMs: number, now: () => number = Date.now) => {
  let kept: KeptOffer | null = null;
  let reading: Promise<boolean> | null = null;
  const readAgain = () =>
    (reading ??= read()
      .then((offered) => {
        kept = { offered, at: now() };
        return offered;
      })
      .catch(() => kept?.offered ?? false)
      .finally(() => {
        reading = null;
      }));
  return async () => {
    if (!kept) return readAgain();
    if (now() - kept.at >= keepMs) void readAgain();
    return kept.offered;
  };
};
