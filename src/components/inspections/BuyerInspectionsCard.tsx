"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import BuyerCard from "@/components/buyers/BuyerCard";
import InspectionForm from "@/components/inspections/LazyInspectionForm";
import InspectionRow from "@/components/inspections/InspectionRow";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import { useHttp } from "@/hooks/useHttp";
import { INSPECTION_API } from "@/constants/inspection";
import { inspectionCardContent } from "@/resources/inspectionsCard";
import { PublicBuyer } from "@/types/buyer";
import { BuyerInspectionsProps, PublicInspection } from "@/types/inspection";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

// The buyer's inspections, newest first, and Book inspection. Booking or
// completing one can move the buyer's stage, so the page gets the buyer back.
// Doc 10 §8: `initial` is the web server's list, for the first render only.
export default function BuyerInspectionsCard({ buyer, onChange, initial }: BuyerInspectionsProps) {
  const { sendHttpRequest, error } = useHttp();
  const [inspections, setInspections] = useState<PublicInspection[] | null>(initial ?? null);
  const fromServer = useRef(Boolean(initial));
  const [booking, setBooking] = useState(false);

  const load = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: INSPECTION_API.INSPECTIONS, method: HttpMethod.Get, params: { buyerId: buyer.id } },
        successRes: (res) => setInspections(res.data.data.inspections as PublicInspection[]),
      }),
    [sendHttpRequest, buyer.id]
  );

  useEffect(() => {
    if (fromServer.current) {
      fromServer.current = false;
      return;
    }
    load();
  }, [load]);

  const changed = (inspection: PublicInspection, next?: PublicBuyer) => {
    setInspections((current) => {
      const others = (current ?? []).filter((existing) => existing.id !== inspection.id);
      return [inspection, ...others].sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
    });
    onChange(next);
  };

  return (
    <BuyerCard id="buyer-inspections" title={inspectionCardContent.cardTitle}>
      <FormError message={error} />
      {inspections && inspections.length === 0 && !booking && <EmptyState message={inspectionCardContent.none} />}
      {inspections && inspections.length > 0 && (
        <ul aria-label={inspectionCardContent.listLabel} className="flex flex-col divide-y divide-cf1f5f9">
          {inspections.map((inspection) => (
            <InspectionRow key={inspection.id} inspection={inspection} buyer={buyer} onChange={changed} />
          ))}
        </ul>
      )}
      {booking ? (
        <InspectionForm
          buyer={buyer}
          onDone={(inspection, next) => {
            setBooking(false);
            changed(inspection, next);
          }}
          onCancel={() => setBooking(false)}
        />
      ) : (
        <Button variant={ButtonVariant.Secondary} className="self-start" onClick={() => setBooking(true)}>
          {inspectionCardContent.book}
        </Button>
      )}
    </BuyerCard>
  );
}
