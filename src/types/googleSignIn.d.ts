import { GoogleOffer, GooglePage } from "@/utils/enum";

// GET /auth/google/pending: what the finishing page must show.
export interface GooglePending {
  page: GooglePage;
  email?: string;
  companyName?: string;
  // The page asked for before Google.
  returnTo?: string;
  // They were joining from Settings.
  joining?: boolean;
  askFirstName?: boolean;
  askLastName?: boolean;
}

export interface GoogleButtonProps {
  offer: GoogleOffer;
  label: string;
  // Under the button, e.g. who it is for.
  hint?: string;
  // The page asked for before signing in.
  redirectTo?: string | null;
}

// How somebody came back from Google without being signed in.
export interface GoogleArrival {
  message: string;
  // The password step, with this email already filled in.
  email?: string;
  returnTo?: string;
  // The password is asked once, and joins Google to this account (row 2).
  joins?: boolean;
  // It is no longer what the page said: read it again.
  onChanged?: () => void;
}

export interface KeptOffer {
  offered: boolean;
  at: number;
}

export interface GoogleCompanyFormProps {
  pending: GooglePending;
  onChanged: () => void;
}

// GET /auth/me/ways-in.
export interface WaysIn {
  hasPassword: boolean;
  google: { email: string; joinedAt: string } | null;
  googleOffered: boolean;
}

export interface GoogleInSettingsProps {
  ways: WaysIn;
  onChanged: () => void;
}

export interface FirstPasswordFormProps {
  onSet: () => void;
}
