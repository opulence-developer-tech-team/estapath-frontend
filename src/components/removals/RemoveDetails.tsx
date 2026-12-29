"use client";

import { SubmitEvent, useCallback, useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useParams, useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useHttp } from "@/hooks/useHttp";
import { useClearOnHide } from "@/hooks/useServerData";
import { openMessages } from "@/lib/openMessages";
import { ROUTES } from "@/constants/auth";
import { buyerPage } from "@/constants/buyer";
import { chatImportPage } from "@/constants/chatImport";
import { groupDayPage } from "@/constants/groupDay";
import { importPage } from "@/constants/import";
import { paymentPage } from "@/constants/payment";
import { buyerRemovalApi } from "@/constants/removal";
import { salePage } from "@/constants/sale";
import { placeholders } from "@/resources/placeholders";
import { removalsContent } from "@/resources/removals";
import { RootState } from "@/store/redux";
import { RemovalBlocker, RemovalPreview } from "@/types/removal";
import { formText } from "@/utils/auth";
import { formatDateInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { ButtonVariant, HttpMethod, LoadingShape } from "@/utils/enum";

const LINK = "inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4";
const sameName = (one: string, two: string) => one.trim().replace(/\s+/g, " ").toLowerCase() === two.trim().replace(/\s+/g, " ").toLowerCase();

// Where one reason is settled.
const settleLink = (buyerId: string, { saleId, paymentId, inspectionId, inspectionDayId, importId, chatImportId }: RemovalBlocker) => {
  const { settle } = removalsContent;
  if (saleId) return { href: salePage(saleId), label: settle.sale };
  if (paymentId) return { href: paymentPage(paymentId), label: settle.payment };
  if (inspectionDayId) return { href: groupDayPage(inspectionDayId), label: settle.day };
  if (inspectionId) return { href: buyerPage(buyerId), label: settle.inspections };
  if (importId) return { href: importPage(importId), label: settle.import };
  if (chatImportId) return { href: chatImportPage(buyerId, chatImportId), label: settle.chat };
  return null;
};

// /buyers/[id]/remove-details (18 §E4): what goes, what stays, what we can't
// reach, and what must be settled first. The name is typed to confirm.
export default function RemoveDetails() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { organization } = useSelector((state: RootState) => state.auth);
  const read = useHttp();
  const remove = useHttp();
  const snackbar = useSnackbar();
  const [preview, setPreview] = useState<RemovalPreview | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  useClearOnHide(() => setPreview(null));

  const { sendHttpRequest } = read;
  const refresh = useCallback(
    () => sendHttpRequest({ requestConfig: { url: buyerRemovalApi(id), method: HttpMethod.Get }, successRes: (res) => setPreview(res.data.data as RemovalPreview) }),
    [sendHttpRequest, id]
  );
  useEffect(() => void refresh(), [refresh]);

  const back = (
    <Link href={ROUTES.BUYERS} onClick={(event) => (event.preventDefault(), router.back())} className={`mb-2 ${LINK}`}>
      {removalsContent.back}
    </Link>
  );
  if (!preview) {
    return (
      <div data-ui-m>
        {back}
        {read.error ? <FormError message={read.error} /> : <LoadingState message={removalsContent.loading} shape={LoadingShape.Card} />}
      </div>
    );
  }

  const { buyer, blockers, keepUntil, cancelledPaidMinor, currency, dayNotes } = preview;
  const day = (value: string) => formatDateInZone(value, organization?.timezone ?? "UTC", organization?.locale);

  const confirm = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = formText(new FormData(event.currentTarget), "name");
    if (!sameName(name, buyer.name)) return setFormError(removalsContent.wrongName);
    setFormError(null);
    remove.sendHttpRequest({
      requestConfig: { url: buyerRemovalApi(id), method: HttpMethod.Post, body: { name, version: preview.version } },
      successRes: () => {
        openMessages.forgetBuyers([id]);
        snackbar.show({ message: removalsContent.removed });
        router.replace(ROUTES.BUYERS);
      },
      // Changed since, or something new stands in the way: the page says what.
      errorRes: (response) => void (response.status === 409 && refresh()),
      onTimeout: refresh,
    });
  };

  return (
    <div data-ui-m>
      {back}
      <PageHeader title={removalsContent.title(buyer.name)} />
      <div className="flex max-w-2xl flex-col gap-4">
        {blockers.length > 0 ? (
          <section aria-labelledby="not-yet" className="flex flex-col gap-3 rounded-c12 border border-cb42318/30 bg-cffffff p-4 shadow-card sm:p-6">
            <h2 id="not-yet" className="text-c18 font-inter-700 text-c0f172a">
              {removalsContent.notYetTitle}
            </h2>
            <ul className="flex flex-col divide-y divide-cf1f5f9">
              {blockers.map((blocker, index) => {
                const link = settleLink(id, blocker);
                return (
                  <li key={index} className="flex flex-col py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <span className="text-c16 tabular-nums wrap-break-word text-c0f172a">{blocker.message}</span>
                    {link && (
                      <Link href={link.href} className={`shrink-0 ${LINK}`}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
            {blockers.some((blocker) => settleLink(id, blocker)) && <p className="text-c14 text-c334155">{removalsContent.notYetHint}</p>}
            <p className="text-c14 text-c334155">{removalsContent.optOutInstead}</p>
          </section>
        ) : (
          <form onSubmit={confirm} aria-label={removalsContent.title(buyer.name)} className="flex flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
            <div className="flex flex-col gap-3 text-c16 text-c334155">
              <p className="font-inter-600 text-c0f172a">{removalsContent.whatGoes}</p>
              <p>{removalsContent.whatStays}</p>
              {keepUntil && <p className="tabular-nums">{removalsContent.kept(day(keepUntil))}</p>}
              {cancelledPaidMinor > 0 && <p className="tabular-nums text-cb42318">{removalsContent.cancelledPaid(formatMoney(cancelledPaidMinor, currency, organization?.locale))}</p>}
              {keepUntil && <p>{removalsContent.callNoMore}</p>}
              <p>{removalsContent.comeBack}</p>
              <p>{removalsContent.sharedFiles}</p>
              <p>{removalsContent.outOfReach}</p>
            </div>
            {dayNotes.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-ce2e8f0 pt-4">
                <h2 className="text-c16 font-inter-700 text-c0f172a">{removalsContent.dayNotesTitle}</h2>
                <p className="text-c14 text-c334155">{removalsContent.dayNotesHint}</p>
                <ul className="flex flex-col gap-2">
                  {dayNotes.map((note) => (
                    <li key={note.inspectionDayId} className="flex flex-col">
                      <span className="text-c14 wrap-break-word text-c0f172a">“{note.note}”</span>
                      <Link href={groupDayPage(note.inspectionDayId)} className={`self-start ${LINK}`}>
                        {removalsContent.openDay(day(note.startsAt))}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <FormError message={formError ?? remove.error} />
            <Input label={removalsContent.typeName(buyer.name)} name="name" placeholder={placeholders.confirmName(buyer.name)} autoComplete="off" autoCapitalize="words" required />
            <div className="grid grid-cols-1 gap-2 sm:flex">
              <Button type="submit" variant={ButtonVariant.Danger} isLoading={remove.isLoading}>
                {removalsContent.confirm}
              </Button>
              <Button variant={ButtonVariant.Secondary} onClick={() => router.back()}>
                {removalsContent.keepThem}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
