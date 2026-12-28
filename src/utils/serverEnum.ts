// Used by the web server only: apart from enum.ts, which every page's first
// visit loads.

// Doc 10 §8.6: why a screen's server read fell back to the browser.
export enum FallbackReason {
  // No access cookie: never signed in here, or more than 15 minutes idle.
  NoCookie = "no-cookie",
  // The API took longer than the wait (3 s).
  Timeout = "timeout",
  // No answer at all: the API is down or unreachable.
  Network = "network",
  // An answer other than 200 (401, 403, 404, 5xx...).
  Status = "status",
  // A redirect, which is never followed.
  Redirect = "redirect",
  // A 200 whose body isn't the API's JSON.
  BadAnswer = "bad-answer",
}

// The User-Agent of every call the web server makes to the API, so the
// API's log and its test-support faults can tell them from a browser's.
export enum CallerAgent {
  WebServer = "estapath-web",
}
