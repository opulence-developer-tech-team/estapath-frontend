import { GoogleArrival } from "@/types/googleSignIn";
import { GoogleOffer } from "@/utils/enum";

// Returned by sign-up, resend-otp and login when the email still needs a code.
export interface PendingVerification {
  email: string;
  resendAvailableInSeconds: number;
}

// POST /auth/verify-email: the code is right, from another browser than the
// one that signed up.
export interface PasswordNeeded {
  email: string;
  companyName: string;
}

// What goes with the code then: the password chosen at sign-up, or a new one.
export type CodeProof = { password: string } | { newPassword: string; confirmPassword: string };

export interface SignUpPasswordStepProps {
  email: string;
  companyName: string;
  isLoading: boolean;
  error: string | null;
  setError: (message: string | null) => void;
  onSubmit: (proof: CodeProof) => void;
  onOtherCode: () => void;
}

export interface AuthCardProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export interface FormErrorProps {
  message: string | null;
  // The screen has its own button to ask again: no second one here.
  hasOwnRetry?: boolean;
}

export interface AuthFormContent {
  title: string;
  description: string;
  submitButtonText: string;
}

// Step-by-step sign-in (UI-M G): the company sign-in and the staff console.
export interface StepSignInFormProps {
  labels: {
    email: string;
    emailPlaceholder: string;
    password: string;
    next: string;
    signingInAs: string;
    useAnotherEmail: string;
    submit: string;
  };
  isLoading: boolean;
  error: string | null;
  setError: (message: string | null) => void;
  // The password step's submit: the same request as before step-by-step.
  // restart() empties the form and goes back to the email step: call it
  // once signed in, so the page Next keeps mounted never shows the account.
  onSubmit: (credentials: { email: string; password: string }, restart: () => void) => void;
  // Shown above the fields on both steps (e.g. "You're already signed in").
  notice?: React.ReactNode;
  // Shown under the password (e.g. "Forgot password?").
  forgotLink?: React.ReactNode;
  // Opens on the password step, for this email.
  startEmail?: string;
  // Under the email step: another way in (Google).
  otherWay?: React.ReactNode;
}

export interface SignInFormProps {
  google: GoogleOffer;
  arrival?: GoogleArrival;
}

export interface SignUpFormProps {
  google: GoogleOffer;
}

export interface AuthFrameProps {
  children: React.ReactNode;
  // The platform's staff console sign-in: its own panel heading.
  staff?: boolean;
}
