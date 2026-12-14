import { preload } from "react-dom";
import appConfig from "@/lib/config";

// Part C (14 December): a GET the screen will make as soon as it runs,
// started with the HTML instead (a <link rel="preload" as="fetch">). The
// browser answers the app's own request (same address, with credentials)
// from it, so the answer downloads alongside the scripts on a slow phone.
// Only in the signed-in layout: a page's own preload would also fire when
// another page prefetches it (its link in the menu), costing a request on
// every page view (seen with /collections while on the home screen).
export const preloadApi = (path: string) => preload(`${appConfig.apiUrl}/api/v1${path}`, { as: "fetch", crossOrigin: "use-credentials" });
