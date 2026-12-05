"use client";

import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import { useHttp } from "@/hooks/useHttp";
import { ExportCsvButtonProps } from "@/types/collections";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

const BOM = "﻿";

// Downloads a CSV export with the file name the API chose
// (attachment; filename="payments-2026-12-05.csv"). The API checks who may.
export default function ExportCsvButton({ url, label, fallbackName, params }: ExportCsvButtonProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();

  const download = () =>
    sendHttpRequest({
      requestConfig: { url, method: HttpMethod.Get, params },
      successRes: (res) => {
        const text = String(res.data);
        const disposition = res.headers["content-disposition"];
        const name = (typeof disposition === "string" && disposition.match(/filename="([^"]+)"/)?.[1]) || fallbackName;
        const href = URL.createObjectURL(new Blob([text.startsWith(BOM) ? text : BOM + text], { type: "text/csv;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = href;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(href), 1000);
      },
    });

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant={ButtonVariant.Secondary} isLoading={isLoading} onClick={download}>
        {label}
      </Button>
      <FormError message={error} />
    </div>
  );
}
