"use client";

import BuyerForm from "@/components/buyers/BuyerForm";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import { useBuyer } from "@/hooks/useBuyer";
import { buyersContent } from "@/resources/buyers";

// /buyers/[id]/edit: the form, filled in once the buyer has loaded.
export default function BuyerEdit() {
  const { buyer, error } = useBuyer();
  if (!buyer) return error ? <FormError message={error} /> : <LoadingState message={buyersContent.loadingBuyer} />;
  return <BuyerForm buyer={buyer} />;
}
