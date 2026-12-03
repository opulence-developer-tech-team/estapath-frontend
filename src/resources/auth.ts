import { AUTH_RULES } from "@/constants/auth";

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
  description: `We sent a ${AUTH_RULES.OTP_LENGTH}-digit code to`,
  code: "Code",
  submit: "Verify email",
  resendPrompt: "Didn't get it?",
  resend: "Send a new code",
  resendIn: (seconds: number) => `You can ask for a new code in ${seconds}s.`,
  resent: "We sent a new code.",
  missingEmail: "Start by signing up or signing in.",
};

export const signInContent = {
  title: "Sign in",
  description: "Welcome back.",
  email: "Email",
  password: "Password",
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
