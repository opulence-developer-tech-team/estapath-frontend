import { eg } from "@/utils/words";

// The examples in the fields of a buyer's page (the rule is in placeholders.ts).

export const buyerPlaceholders = {
  pauseReason: eg("Travelling until the 13th"),
  // 5c: a pasted bank alert.
  bankAlert: eg("Credit Alert: NGN250,000.00 from AMAKA OKAFOR, Ref: TRF-2291-0045, 02/12/2026"),
  // Buyers and follow-ups
  nextAction: eg("Call back after 5pm"),
  lostNote: eg("Bought from another developer"),
  cancelReason: eg("The buyer was ill"),
  pastedMessage: eg("Hi, I saw your TikTok about Palm Grove (TK-01). How much is a plot?"),
  optOutUndoReason: eg("The buyer asked us to call again"),
};
