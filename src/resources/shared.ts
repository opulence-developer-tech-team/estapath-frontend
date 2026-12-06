export const sharedContent = {
  appName: "Estapath",
  appDescription: "The AI sales assistant for property developers.",
  genericError: "Something went wrong. Please try again.",
  networkError: "Network error. Please check your internet connection.",
  // The API answered 503 or didn't answer in time (P2-FIX); same words as the API.
  serviceUnavailable: "Service temporarily unavailable, please try again.",
  tryAgain: "Try again",
  sessionExpired: "Your session has ended. Please sign in again.",
  loading: "Loading…",
  showPassword: "Show",
  hidePassword: "Hide",
  signOut: "Sign out",
  // The visible initials are part of the name, so a speech user can say what they see (WCAG 2.5.3).
  accountMenu: (initials: string) => `Account menu, ${initials}`,
  save: "Save changes",
  moreDetails: "More details",
  cancel: "Cancel",
  // Desktop sign-in panel.
  authPanelTitle: "Every buyer and every payment, in one calm place.",
  authPanelText: "Estapath follows up with your buyers, keeps payment plans on track and shows your team what needs doing today.",
  authPanelFooter: "For property developers and their sales teams.",
  // An address that leads nowhere (src/app/not-found.tsx).
  notFoundTitle: "Page not found",
  notFoundText: "This address doesn't lead to a page in Estapath.",
  notFoundHint: "It may have been typed or copied wrongly. Everything is still where it was.",
  goHome: "Go to the home page",
};
