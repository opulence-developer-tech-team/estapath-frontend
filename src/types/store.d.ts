import { OrganizationMarket } from "@/types/estate";
import { PublicOrganization, PublicPlatformAdmin, PublicUser } from "@/types/user";

export interface AuthState {
  user: PublicUser | null;
  organization: PublicOrganization | null;
  // True after the user signs out in this tab, so the signed-in layout
  // doesn't try to load the session again (and report it as expired).
  signedOut: boolean;
  // The organisation's market (Part B): read once per tab, not once per page.
  market: OrganizationMarket | null;
}

export interface PlatformState {
  admin: PublicPlatformAdmin | null;
}
