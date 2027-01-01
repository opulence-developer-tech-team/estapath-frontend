import { AUTH_RULES } from "@/constants/auth";
import { sharedContent } from "@/resources/shared";
import { IconName } from "@/utils/enum";

// The brand panel beside every account page (UI-M C): the desktop panel, the
// tablet band, never on a phone.
export const authPanelContent = {
  title: sharedContent.tagline,
  text: "Estapath follows up with your buyers, keeps payment plans on track and shows your team what needs doing today.",
  points: [
    { icon: IconName.Megaphone, text: "Find more buyers" },
    { icon: IconName.Check, text: "Close more sales" },
    { icon: IconName.Money, text: "Collect every instalment" },
  ],
  pointsLabel: "What Estapath does",
  footer: "For property developers and their sales teams.",
  // A real customer's words, with their name and company, once one agrees
  // to be quoted. Empty until then: never an invented testimonial.
  quote: null as { text: string; name: string; company: string } | null,
  // The platform's own staff sign-in: so staff know it's the staff console.
  staffTitle: "Estapath staff console",
  staffText: "For Estapath staff only: support, onboarding and the platform's health.",
};

export const signUpContent = {
  title: "Create your Estapath account",
  description: "Set up your company. You can invite your sales team next.",
  organizationName: "Company name",
  country: "Country",
  currency: "Currency",
  currencyHint: "Used for every price and payment. It can't be changed after your first sale.",
  timezone: "Time zone",
  firstName: "First name",
  lastName: "Last name",
  email: "Work email",
  password: "Password",
  passwordHint: `At least ${AUTH_RULES.PASSWORD_MIN_LENGTH} characters, with upper and lower case letters, a number and a symbol.`,
  confirmPassword: "Confirm password",
  submit: "Create account",
  switchPrompt: "Already have an account?",
  switchLink: "Sign in",
  passwordsDiffer: "Passwords do not match.",
};

export const verifyEmailContent = {
  title: "Check your email",
  // The same words whatever the email has (doc 19 §D9): its inbox is told if
  // there is an account already, this page isn't.
  description: (email: string) => `We sent a message to ${email}. Type the ${AUTH_RULES.OTP_LENGTH}-digit code in it.`,
  code: "Code",
  codeHint: "No code in the message? It says what to do instead.",
  submit: "Verify email",
  resendPrompt: "Didn't get it?",
  resend: "Send a new code",
  resendIn: (seconds: number) => `You can ask for a new code in ${seconds}s.`,
  resent: "If this email is waiting for a code, a new one is on its way.",
  missingEmail: "Start by signing up or signing in.",
};

// The code was right, on another browser than the one that signed up.
export const signUpPasswordContent = {
  title: "Your password",
  description: (company: string) => `Your email is confirmed. Type the password you chose when you signed up ${company}.`,
  chooseDescription: (company: string) => `Your email is confirmed. Choose a password for ${company}. Any password chosen before stops working.`,
  password: "Password",
  newPassword: "New password",
  confirmPassword: "Confirm new password",
  submit: "Sign in",
  choose: "Set password and sign in",
  iDidNot: "I didn't choose one, or I forgot it",
  iChoseOne: "I chose one when I signed up",
  otherCode: "Type another code",
};

export const signInContent = {
  title: "Sign in",
  // A shared link's title (the page's own is "Sign in | Estapath").
  linkTitle: "Sign in to Estapath",
  description: "Welcome back.",
  email: "Email",
  emailPlaceholder: "e.g. name@company.com",
  password: "Password",
  // Step-by-step sign-in (UI-M G): the email, then the password.
  next: "Continue",
  signingInAs: "Signing in as",
  useAnotherEmail: "Use another email",
  submit: "Sign in",
  forgot: "Forgot password?",
  switchPrompt: "New to Estapath?",
  switchLink: "Create an account",
  passwordChanged: "Password changed. Sign in with your new password.",
  alreadySignedIn: "You're already signed in.",
  continue: "Continue",
};

export const forgotPasswordContent = {
  title: "Reset your password",
  description: "Enter your email and we'll send you a code.",
  email: "Email",
  submit: "Send code",
  back: "Back to sign in",
};

export const resetPasswordContent = {
  title: "Choose a new password",
  description: "Enter the code we emailed you and a new password.",
  email: "Email",
  code: "Code",
  newPassword: "New password",
  confirmPassword: "Confirm new password",
  submit: "Change password",
};

export const acceptInviteContent = {
  title: (organizationName: string) => `Join ${organizationName}`,
  description: (role: string) => `You've been invited as ${role}. Set up your account to continue.`,
  email: "Email",
  firstName: "First name",
  lastName: "Last name",
  password: "Password",
  confirmPassword: "Confirm password",
  submit: "Join team",
  checking: "Checking your invitation…",
  missingToken: "This invitation link is incomplete. Open the link from your email again.",
};

export const invalidEmailMessage = "Please enter a valid email address.";
