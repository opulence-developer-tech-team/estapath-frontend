import { Permission, TourCard } from "@/utils/enum";

// By what this rep may do now, so "Show me around" follows a later change.
export const tourCards = (permissions: Permission[]) =>
  [TourCard.Today, TourCard.Buyer, TourCard.Payment, TourCard.Gate].filter((card) => card !== TourCard.Payment || permissions.includes(Permission.RecordPayments));
