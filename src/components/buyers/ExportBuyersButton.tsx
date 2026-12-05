"use client";

import ExportCsvButton from "@/components/shared/ExportCsvButton";
import { BUYER_API } from "@/constants/buyer";
import { buyersContent } from "@/resources/buyers";
import { ExportBuyersButtonProps } from "@/types/buyer";

// Downloads the buyers on screen (same stage, search and enquiry date) as a CSV file.
// Shown to Owner/Admins and to reps with Export data; the API checks again.
export default function ExportBuyersButton({ stage, search, enquiredFrom }: ExportBuyersButtonProps) {
  const filtered = Boolean(stage || search || enquiredFrom);
  return (
    <ExportCsvButton
      url={BUYER_API.EXPORT}
      label={filtered ? buyersContent.exportFiltered : buyersContent.exportCsv}
      fallbackName="buyers.csv"
      params={{ ...(stage && { stage }), ...(search && { search }), ...(enquiredFrom && { enquiredFrom }) }}
    />
  );
}
