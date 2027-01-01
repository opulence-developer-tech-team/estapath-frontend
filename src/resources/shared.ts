export const sharedContent = {
  appName: "Estapath",
  // PROJECT_SPEC §1 and §15 item 1 (doc 19 §E): on sign in and sign up, in
  // the page title, in a shared link's preview and in both READMEs.
  tagline: "The AI sales and collections assistant for property developers.",
  homeTitle: "Estapath: the AI sales and collections assistant for property developers",
  genericError: "Something went wrong. Please try again.",
  networkError: "Network error. Please check your internet connection.",
  // The API answered 503 or didn't answer in time (P2-FIX); same words as the API.
  serviceUnavailable: "Service temporarily unavailable, please try again.",
  tryAgain: "Try again",
  close: "Close",
  // A write that timed out may still have been saved by the server (A1):
  // the page re-reads what it shows, so the person can see.
  maybeSaved: "This may have been saved. Check below.",
  // Signed-out pages: nothing to check below; sending it again is safe.
  maybeDone: "No answer in time. It may have gone through: tap the same button again. It will not be done twice.",
  maybeSavedPhoto: "No answer in time; it may have been saved. Choose the same photo again: it will not be added twice.",
  sessionExpired: "Your session has ended. Please sign in again.",
  loading: "Loading…",
  couldNotOpen: "This couldn't be opened",
  showPassword: "Show",
  hidePassword: "Hide",
  signOut: "Sign out",
  marksWaiting: "Marks from a group day are waiting on this phone. If you sign out they are deleted. Sign out?",
  // The visible initials are part of the name, so a speech user can say what they see (WCAG 2.5.3).
  accountMenu: (initials: string) => `Account menu, ${initials}`,
  save: "Save changes",
  moreDetails: "More details",
  cancel: "Cancel",
  // An address that leads nowhere (src/app/not-found.tsx).
  notFoundTitle: "Page not found",
  notFoundText: "This address doesn't lead to a page in Estapath.",
  notFoundHint: "It may have been typed or copied wrongly. Everything is still where it was.",
  goHome: "Go to the home page",
};
