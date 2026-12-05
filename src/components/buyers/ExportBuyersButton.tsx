"use client";

import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import { useHttp } from "@/hooks/useHttp";
import { BUYER_API } from "@/constants/buyer";
import { buyersContent } from "@/resources/buyers";
import { ExportBuyersButtonProps } from "@/types/buyer";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

const BOM = "﻿";
const FALLBACK_NAME = "buyers.csv";

// The file name the API chose: attachment; filename="buyers-2026-12-05.csv".
const fileName = (disposition: unknown) => (typeof disposition === "string" && disposition.match(/filename="([^"]+)"/)?.[1]) || FALLBACK_NAME;

// Downloads the buyers on screen (same stage, search and enquiry date) as a CSV file.
// Shown to Owner/Admins and to reps with Export data; the API checks again.
export default function ExportBuyersButton({ stage, search, enquiredFrom }: ExportBuyersButtonProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const filtered = Boolean(stage || search || enquiredFrom);

  const download = () =>
    sendHttpRequest({
      requestConfig: { url: BUYER_API.EXPORT, method: HttpMethod.Get, params: { ...(stage && { stage }), ...(search && { search }), ...(enquiredFrom && { enquiredFrom }) } },
      successRes: (res) => {
        const text = String(res.data);
        const url = URL.createObjectURL(new Blob([text.startsWith(BOM) ? text : BOM + text], { type: "text/csv;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName(res.headers["content-disposition"]);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
    });

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant={ButtonVariant.Secondary} isLoading={isLoading} onClick={download}>
        {filtered ? buyersContent.exportFiltered : buyersContent.exportCsv}
      </Button>
      <FormError message={error} />
    </div>
  );
}
