// What the finishing page shows after Google (doc 19 §D4).
// Mirrors GooglePage in estapath-backend/src/googleSignIn/enum.ts.
export enum GooglePage {
  StartAgain = "start_again",
  NewCompany = "new_company",
  Password = "password",
  OtherGoogleAccount = "other_google_account",
  TakenByAnother = "taken_by_another",
  NotConfirmed = "not_confirmed",
  NotForReps = "not_for_reps",
  Deactivated = "deactivated",
  Suspended = "suspended",
  Invited = "invited",
  Declined = "declined",
  NoAnswer = "no_answer",
  AlreadyUsed = "already_used",
  BadAnswer = "bad_answer",
}

// Whether a visitor sees the Google button.
export enum GoogleOffer {
  None = "none",
  Button = "button",
  // Inside another app's browser, where Google refuses to work.
  OpenInBrowser = "open_in_browser",
}
