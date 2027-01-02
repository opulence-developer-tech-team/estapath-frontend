import { GooglePage } from "@/utils/enum";

export const googleContent = {
  title: "Sign in with Google",
  signIn: "Sign in with Google",
  signUp: "Sign up with Google",
  ownersOnly: "For Owners and Admins. Sales reps sign in with their email.",
  or: "or",
  openInBrowser: "To use Google, open this page in Chrome or Safari.",
  loading: "Finishing with Google…",
  invitedTitle: "You have an invitation",
  invited: (company: string) => `You have an invitation to join ${company}. Open the link in that email.`,
  aCompany: "a company",
  // Row 8: said before the tap, because one email has one account.
  ownCompany: "Create my own company instead",
  ownCompanyWarning: "You won't be able to use the invitation after that: one email has one account.",
  newCompanyTitle: "One thing Google can't tell us",
  newCompany: "Your company's name and country. Then you're in.",
  nameTooTitle: "What Google can't tell us",
  nameToo: "Your name, your company and its country. Then you're in.",
  signedInAs: "Google account",
  currencyAndZone: (currency: string, zone: string) => `Prices in ${currency}, ${zone} time.`,
  change: "Change",
  changeLabel: "Change the currency and time zone",
  create: "Create my company",
  backToSettings: "Back to Settings",
  backToSignIn: "Back to sign in",
};

// The sign-in form, with why Google didn't sign the person in (doc 19 §D4).
export const GOOGLE_MESSAGES: Record<Exclude<GooglePage, GooglePage.Invited | GooglePage.NewCompany>, string> = {
  [GooglePage.StartAgain]: "Start again from this browser.",
  [GooglePage.Password]: "You already have an Estapath account. Sign in with your password once; after that, Google opens it.",
  [GooglePage.TakenByAnother]: "This Google account already opens another Estapath account.",
  [GooglePage.OtherGoogleAccount]: "This account opens with another Google account. Sign in with your password, then change it in Settings.",
  [GooglePage.NotConfirmed]: "Google hasn't confirmed this email yet. Confirm it with Google, or use your email and password here.",
  [GooglePage.NotForReps]: "Google is for Owners and Admins. Sign in with your email and password.",
  [GooglePage.Deactivated]: "Your account has been deactivated. Please contact your organisation's owner.",
  [GooglePage.Suspended]: "Your organisation's account is suspended. Please contact support.",
  [GooglePage.Declined]: "You didn't finish with Google. Try again, or use your email.",
  [GooglePage.NoAnswer]: "Google isn't answering. Use your email and password, or try again.",
  [GooglePage.AlreadyUsed]: "That sign-in was already used. Try again.",
  [GooglePage.BadAnswer]: "We couldn't check Google's answer. Try again, or use your email.",
};

// Settings, Security: how this person gets in (doc 19 §D6).
export const waysInContent = {
  title: "Sign in with Google",
  joined: "Google opens this account, as:",
  notJoined: "Open your account with Google, as well as with your password.",
  join: "Join a Google account",
  takeOff: "Take Google off",
  takenOff: "Google is off, and your other devices are signed out.",
  password: "Your password",
  passwordWhy: "So that nobody else at your phone can change this.",
  takeOffWhy: "You then sign in with your password. Your other devices are signed out.",
  goOn: "Go on",
  cancel: "Cancel",
  needsPassword: "To take it off, set a password first, so you can still get in.",
  passwordTitle: "Set a password",
  passwordDescription: "You have no password yet. With one, you can get in without Google.",
  sendCode: "Email me a code",
  codeSent: (email: string) => `We sent a 6-digit code to ${email}.`,
  sendAgain: "Send a new code",
  setPassword: "Set password",
  passwordSet: "Password set. You can sign in with it from now on.",
};
