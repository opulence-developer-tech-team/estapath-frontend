import { PublicInvitation, PublicUser } from "@/types/user";

export interface ChildrenProps {
  children: React.ReactNode;
}

export interface TeamMemberRowProps {
  member: PublicUser;
  isSelf: boolean;
  onChanged: (member: PublicUser) => void;
}

export interface InvitationRowProps {
  invitation: PublicInvitation;
  onChanged: () => void;
}

export interface InviteFormProps {
  onInvited: () => void;
}

export interface AccountMenuProps {
  user: PublicUser;
  onSignOut: () => void;
  isSigningOut: boolean;
}
