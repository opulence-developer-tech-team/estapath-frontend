import { PublicOrganization, PublicPlatformAdmin, PublicUser } from "@/types/user";

export interface AuthState {
  user: PublicUser | null;
  organization: PublicOrganization | null;
}

export interface PlatformState {
  admin: PublicPlatformAdmin | null;
}
