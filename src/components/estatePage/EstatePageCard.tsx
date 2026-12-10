"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import StatusBadge from "@/components/shared/StatusBadge";
import ShareEstateButton from "@/components/estatePage/ShareEstateButton";
import { useHttp } from "@/hooks/useHttp";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { ROUTES } from "@/constants/auth";
import { estatePageApi, estatePageStatsApi } from "@/constants/estate";
import { estatePageContent, PAGE_SOURCE_LABELS } from "@/resources/estatePage";
import { RootState } from "@/store/redux";
import { EstatePageCardProps, EstatePageStats } from "@/types/estate";
import { BadgeTone, ButtonVariant, EstateStatus, HttpMethod, Role } from "@/utils/enum";

// The estate's public page: whether it is published and its address
// (everyone, to share it), publishing and search engines (Owner/Admin), and
// which campaign or share brought its visits and WhatsApp enquiries.
export default function EstatePageCard({ estate, onChange }: EstatePageCardProps) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const organization = useSelector((state: RootState) => state.auth.organization);
  const change = useHttp();
  const statsRequest = useHttp();
  const snackbar = useSnackbar();
  const [stats, setStats] = useState<EstatePageStats | null>(null);
  const { page } = estate;
  const approved = Boolean(estate.summary?.propertyInfo.approvedVersion);
  const active = estate.status === EstateStatus.Active;
  const sendStats = statsRequest.sendHttpRequest;

  useEffect(() => {
    if (!isOwner) return;
    sendStats({
      requestConfig: { url: estatePageStatsApi(estate.id), method: HttpMethod.Get },
      successRes: (res) => setStats(res.data.data.stats as EstatePageStats),
    });
  }, [isOwner, sendStats, estate.id, page.published]);

  const save = (body: { published: boolean; searchEngines?: boolean }) => {
    if (!body.published && page.published && body.searchEngines === undefined && !window.confirm(estatePageContent.confirmUnpublish)) return;
    change.sendHttpRequest({
      requestConfig: { url: estatePageApi(estate.id), method: HttpMethod.Patch, body },
      successRes: (res) => {
        snackbar.show({ message: res.data.description as string });
        onChange();
      },
    });
  };

  const copy = async () => {
    if (!page.url) return;
    try {
      await navigator.clipboard.writeText(page.url);
      snackbar.show({ message: estatePageContent.copied });
    } catch {
      // Copying isn't allowed everywhere: the address is on screen to copy by hand.
      snackbar.show({ message: estatePageContent.copyFailed });
    }
  };

  return (
    <section aria-labelledby="estate-page-title" className="flex flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="estate-page-title" className="text-c18 font-inter-700 text-c0f172a">
          {estatePageContent.title}
        </h2>
        <StatusBadge label={page.published ? estatePageContent.published : estatePageContent.notPublished} tone={page.published ? BadgeTone.Good : BadgeTone.Neutral} />
      </div>
      <p className="text-c14 text-c5b6b80">{estatePageContent.intro}</p>
      <FormError message={change.error} />

      {!approved && <p role="note" className="rounded-c12 border border-cf3d58a bg-cfff6df px-4 py-3 text-c14 font-inter-500 text-c7a4a04">{estatePageContent.needsApproval}</p>}

      {page.published && page.url && (
        <div className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-3 sm:p-4">
          <p className="text-c14 font-inter-500 text-c0f172a">{estatePageContent.address}</p>
          <p className="break-all text-c14 tabular-nums text-c334155" data-testid="estate-page-url">
            {page.url}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button variant={ButtonVariant.Secondary} onClick={copy}>
              {estatePageContent.copyLink}
            </Button>
            <a
              href={page.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-c12 border border-ce2e8f0 bg-cffffff px-4 text-c14 font-inter-600 text-c0f172a"
            >
              {estatePageContent.openPage}
            </a>
          </div>
          <p className="text-c14 text-c5b6b80">{estatePageContent.publishedNote}</p>
        </div>
      )}

      {page.published && active && <ShareEstateButton estateId={estate.id} className="sm:self-start" />}

      {isOwner && (
        <div className="flex flex-col gap-3 border-t border-cf1f5f9 pt-4">
          {(page.published || (approved && active)) && (
            <Button
              variant={page.published ? ButtonVariant.Secondary : ButtonVariant.Primary}
              isLoading={change.isLoading}
              onClick={() => save({ published: !page.published })}
              className="sm:self-start"
            >
              {page.published ? estatePageContent.unpublish : estatePageContent.publish}
            </Button>
          )}
          {page.published && (
            <label className="flex min-h-11 items-start gap-3 text-c14 text-c0f172a">
              <input
                type="checkbox"
                checked={page.searchEngines}
                disabled={change.isLoading}
                onChange={(event) => save({ published: true, searchEngines: event.target.checked })}
                className="mt-0.5 size-5 shrink-0 accent-c1a5c48"
              />
              <span>
                <span className="block font-inter-600">{estatePageContent.searchEngines}</span>
                <span className="block text-c5b6b80">{estatePageContent.searchEnginesHint}</span>
              </span>
            </label>
          )}
          {!organization?.salesPhoneE164 && (
            <p role="note" className="flex flex-col gap-1 rounded-c12 border border-cf3d58a bg-cfff6df px-4 py-3 text-c14 font-inter-500 text-c7a4a04 sm:flex-row sm:items-center sm:justify-between">
              {estatePageContent.noWhatsApp}
              <Link href={ROUTES.SETTINGS_ORGANIZATION} className="inline-flex min-h-11 items-center font-inter-600 underline underline-offset-4">
                {estatePageContent.addWhatsApp}
              </Link>
            </p>
          )}
        </div>
      )}

      {isOwner && stats && (
        <div className="flex flex-col gap-2 border-t border-cf1f5f9 pt-4">
          <h3 className="text-c16 font-inter-700 text-c0f172a">{estatePageContent.visitsTitle(stats.days)}</h3>
          <p className="text-c14 text-c5b6b80">{estatePageContent.visitsIntro}</p>
          {stats.bySource.length === 0 ? (
            <p className="text-c14 text-c334155">{estatePageContent.visitsNone}</p>
          ) : (
            <table className="w-full text-left text-c14" aria-label={estatePageContent.visitsTitle(stats.days)}>
              <thead>
                <tr className="border-b border-ce2e8f0 text-c5b6b80">
                  <th scope="col" className="py-2 pr-3 font-inter-600">{estatePageContent.source}</th>
                  <th scope="col" className="py-2 pr-3 text-right font-inter-600">{estatePageContent.views}</th>
                  <th scope="col" className="py-2 text-right font-inter-600">{estatePageContent.enquiries}</th>
                </tr>
              </thead>
              <tbody>
                {stats.bySource.map((row) => (
                  <tr key={`${row.source}-${row.label}`} className="border-b border-cf1f5f9">
                    <th scope="row" className="py-2 pr-3 font-inter-500 wrap-break-word text-c0f172a">
                      <span className="block text-c12 text-c5b6b80">{PAGE_SOURCE_LABELS[row.source]}</span>
                      {row.label}
                    </th>
                    <td className="py-2 pr-3 text-right tabular-nums text-c334155">{row.views}</td>
                    <td className="py-2 text-right tabular-nums text-c334155">{row.enquiries}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" className="py-2 pr-3 font-inter-700 text-c0f172a">{estatePageContent.total}</th>
                  <td className="py-2 pr-3 text-right font-inter-700 tabular-nums text-c0f172a">{stats.views}</td>
                  <td className="py-2 text-right font-inter-700 tabular-nums text-c0f172a">{stats.enquiries}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
