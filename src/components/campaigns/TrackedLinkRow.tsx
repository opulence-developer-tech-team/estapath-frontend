"use client";

import { useEffect, useState } from "react";
import { useHttp } from "@/hooks/useHttp";
import { campaignLinkApi } from "@/constants/campaign";
import { LINK_STATUS_LABELS, campaignsContent } from "@/resources/campaigns";
import { PublicTrackedLink, TrackedLinkRowProps } from "@/types/campaign";
import StatusBadge from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";
import { BadgeTone, HttpMethod, TrackedLinkStatus } from "@/utils/enum";

const linkButton =
  "inline-flex min-h-11 items-center px-1 text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4 disabled:opacity-60";

// One tracked link: where it appears, its short address with Copy, its
// clicks, its QR code (loaded when asked for) and On/Off.
export default function TrackedLinkRow({ campaign, link, onChange }: TrackedLinkRowProps) {
  const status = useHttp();
  const { sendHttpRequest: sendQrRequest, error: qrError } = useHttp();
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const on = link.status === TrackedLinkStatus.Active;

  // The SVG comes through the API client (the page only shows images from
  // itself, data: and blob:), then is shown and downloaded from a blob.
  useEffect(() => {
    if (!showQr || qrUrl) return;
    sendQrRequest({
      requestConfig: { url: `${campaignLinkApi(campaign.id, link.id)}/qr.svg`, method: HttpMethod.Get },
      successRes: (res) => setQrUrl(URL.createObjectURL(new Blob([String(res.data)], { type: "image/svg+xml" }))),
    });
  }, [showQr, qrUrl, sendQrRequest, campaign.id, link.id]);

  useEffect(() => () => void (qrUrl && URL.revokeObjectURL(qrUrl)), [qrUrl]);

  const copy = async () => {
    await navigator.clipboard.writeText(link.url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const toggle = () =>
    status.sendHttpRequest({
      requestConfig: {
        url: `${campaignLinkApi(campaign.id, link.id)}/status`,
        method: HttpMethod.Patch,
        body: { status: on ? TrackedLinkStatus.Disabled : TrackedLinkStatus.Active },
      },
      successRes: (res) => onChange(res.data.data.link as PublicTrackedLink),
    });

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block wrap-break-word text-c16 font-inter-700 text-c0f172a">{link.label}</span>
          <span className={cn("block break-all text-c14 tabular-nums", on ? "text-c334155" : "text-c5b6b80 line-through")}>{link.url}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <StatusBadge label={LINK_STATUS_LABELS[link.status]} tone={on ? BadgeTone.Good : BadgeTone.Neutral} />
          <span className="text-c14 tabular-nums text-c5b6b80">{campaignsContent.clicks(link.clicks)}</span>
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-x-4">
        <button type="button" className={linkButton} onClick={copy} aria-label={`${campaignsContent.copy} ${link.label}`}>
          {copied ? campaignsContent.copied : campaignsContent.copy}
        </button>
        <button type="button" className={linkButton} aria-expanded={showQr} onClick={() => setShowQr((current) => !current)}>
          {showQr ? campaignsContent.hideQr : campaignsContent.showQr}
        </button>
        <button type="button" className={linkButton} disabled={status.isLoading} onClick={toggle} aria-label={`${on ? campaignsContent.turnOff : campaignsContent.turnOn} ${link.label}`}>
          {on ? campaignsContent.turnOff : campaignsContent.turnOn}
        </button>
      </span>
      {(status.error || qrError) && (
        <p role="alert" className="text-c14 font-inter-500 text-cb42318">
          {status.error ?? qrError}
        </p>
      )}
      {showQr && qrUrl && (
        <span className="flex flex-col items-start gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- a blob URL made here */}
          <img src={qrUrl} alt={campaignsContent.qrAlt(link.label)} width={192} height={192} className="size-48 rounded-c12 border border-cf1f5f9 bg-cffffff" />
          <a href={qrUrl} download={`qr-${campaign.refCode}-${link.slug}.svg`} className={linkButton}>
            {campaignsContent.downloadQr}
          </a>
        </span>
      )}
    </li>
  );
}
