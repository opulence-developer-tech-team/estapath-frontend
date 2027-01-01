import { GoogleOffer, GooglePage } from "@/utils/enum";

// GET /auth/google/pending: what the finishing page must show.
export interface GooglePending {
  page: GooglePage;
  email?: string;
  companyName?: string;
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
}

export interface KeptOffer {
  offered: boolean;
  at: number;
}
