import { ServerData, ServerScreenProps } from "@/types/serverData";
import { SetupAnswer } from "@/types/setup";
import { BuyerSummary, StageCounts } from "@/types/buyer";
import { PublicInspection } from "@/types/inspection";
import { OverdueSale } from "@/types/collections";
import { PublicInvitation, PublicUser, SignedInAccount } from "@/types/user";

export interface ChildrenProps {
  children: React.ReactNode;
}

// Doc 10 §8: `pending` is the placeholder frame shown while the session is
// read on the web server; its buttons wait for the real frame.
export interface AppShellProps extends ChildrenProps {
  pending?: boolean;
}

// Doc 10 §8: the server's /auth/me for this page load (null: it fell back,
// and the browser reads it as before).
export interface SessionGateProps extends ChildrenProps {
  session?: Promise<ServerData<SignedInAccount> | null>;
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

// Mirrors IDashboard in estapath-backend/src/dashboard/interface.ts.
export interface DashboardList<T> {
  count: number;
  items: T[];
}

export interface DashboardSummary {
  monthStart: string;
  weekStart: string;
  weekEnd: string;
  todayStart: string;
  enquiredThisMonth: number;
  inspectionsThisWeek: number;
  stageCounts: StageCounts;
  collections: { currency: string; collectedMinor: number; pendingMinor: number };
  attention: {
    overdueNextActions: DashboardList<BuyerSummary>;
    inspectionsToday: DashboardList<PublicInspection>;
    overdueInstalments: DashboardList<OverdueSale>;
    unassigned?: DashboardList<BuyerSummary>;
  };
  recentBuyers: BuyerSummary[];
}

// Home's server data: the figures, and for a company still setting up, what
// is left to do (null: not asked, or read in the browser).
export type HomeData = [DashboardSummary, SetupAnswer | null];

export interface HomePanelProps extends ServerScreenProps<HomeData> {
  // Opened from the menu's "Setup checklist".
  openChecklist?: boolean;
}

export interface KeyNumbersProps {
  summary: DashboardSummary;
  isOwner: boolean;
  locale?: string;
  timezone?: string;
}

export interface AttentionPanelProps {
  summary: DashboardSummary;
  isOwner: boolean;
  locale?: string;
  timezone?: string;
}

export interface RecentBuyersProps {
  buyers: BuyerSummary[];
  showAssignee: boolean;
  locale?: string;
  timezone?: string;
  now: number;
}

export interface DashboardEmptyProps {
  isOwner: boolean;
}
