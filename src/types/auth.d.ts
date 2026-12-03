// Returned by sign-up, resend-otp and login when the email still needs a code.
export interface PendingVerification {
  email: string;
  resendAvailableInSeconds: number;
}

export interface AuthCardProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export interface FormErrorProps {
  message: string | null;
}

export interface AuthFormContent {
  title: string;
  description: string;
  submitButtonText: string;
}
