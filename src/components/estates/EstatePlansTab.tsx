"use client";

import EstateShell from "@/components/estates/EstateShell";
import PaymentPlansPanel from "@/components/paymentPlans/PaymentPlansPanel";

// /estates/[id]/payment-plans: how buyers can pay for this estate's units.
export default function EstatePlansTab() {
  return <EstateShell>{(estate, refresh) => <PaymentPlansPanel estate={estate} onChange={refresh} />}</EstateShell>;
}
