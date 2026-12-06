import { BuyerSummary, StageCounts } from "@/types/buyer";
import { PublicInspection } from "@/types/inspection";
import { OverdueSale } from "@/types/collections";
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
