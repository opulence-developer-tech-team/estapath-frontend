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
  newCompanyTitle: "You're new here",
  newCompany: "No Estapath account uses this email yet. Create one to go on.",
  createAccount: "Create an account",
  backToSignIn: "Back to sign in",
};

// The sign-in form, with why Google didn't sign the person in (doc 19 §D4).
export const GOOGLE_MESSAGES: Record<Exclude<GooglePage, GooglePage.Invited | GooglePage.NewCompany>, string> = {
  [GooglePage.StartAgain]: "Start again from this browser.",
  [GooglePage.Password]: "Sign in with your password once.",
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
