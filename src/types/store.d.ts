import { PublicOrganization, PublicPlatformAdmin, PublicUser } from "@/types/user";

export interface AuthState {
  user: PublicUser | null;
  organization: PublicOrganization | null;
  // True after the user signs out in this tab, so the signed-in layout
  // doesn't try to load the session again (and report it as expired).
  signedOut: boolean;
}

export interface PlatformState {
  admin: PublicPlatformAdmin | null;
}
