"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { OPT_OUT_UNDO_REASON_MAX, optOutUndoApi } from "@/constants/chatImport";
import { chatImportsContent } from "@/resources/chatImports";
import { placeholders } from "@/resources/placeholders";
import { RootState } from "@/store/redux";
import { PublicBuyer } from "@/types/buyer";
import { formatDateInZone } from "@/utils/format";
import { ButtonVariant, HttpMethod, IconName, Role } from "@/utils/enum";

// 5d (13 §6.6, correction 2.3): near the top of the buyer's page, in the
// warning style: who marked the buyer as asking not to be contacted, and
// when. An Owner/Admin or the assigned rep can undo it, with a reason.
export default function OptedOutBanner({ buyer, onChange }: { buyer: PublicBuyer; onChange: (next: PublicBuyer) => void }) {
  const user = useSelector((state: RootState) => state.auth.user);
  const organization = useSelector((state: RootState) => state.auth.organization);
  const undo = useHttp();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  if (!buyer.optedOut) return null;

  const canUndo = user?.role === Role.OwnerAdmin || buyer.assignedUser?.id === user?.id;
  const when = buyer.optedOutAt ? formatDateInZone(buyer.optedOutAt, organization?.timezone, organization?.locale) : "";
  const submit = () => {
    setProblem(null);
    if (reason.trim().length < 3) return setProblem(chatImportsContent.undoReasonShort);
    void undo.sendHttpRequest({
      requestConfig: { url: optOutUndoApi(buyer.id), method: HttpMethod.Post, body: { reason: reason.trim() } },
      successRes: (res) => {
        setOpen(false);
        setReason("");
        onChange(res.data.data.buyer as PublicBuyer);
      },
    });
  };

  return (
    <section role="note" aria-label={chatImportsContent.doNotContact} className="flex flex-col gap-3 rounded-c12 border border-cf3d58a bg-cfff6df p-4">
      <p className="inline-flex items-start gap-2 text-c16 font-inter-700 text-c7a4a04">
        <Icon name={IconName.Alert} className="mt-0.5 size-5 shrink-0" />
        {chatImportsContent.optedOutBanner(buyer.optedOutBy?.name ?? chatImportsContent.someone, when)}
      </p>
      <p className="text-c14 text-c7a4a04">{chatImportsContent.optedOutHint}</p>
      {canUndo && !open && (
        <div>
          <Button variant={ButtonVariant.Secondary} onClick={() => setOpen(true)}>
            {chatImportsContent.undo}
          </Button>
        </div>
      )}
      {open && (
        <form
          aria-label={chatImportsContent.undoTitle}
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          noValidate
        >
          <p className="text-c16 font-inter-600 text-c0f172a">{chatImportsContent.undoTitle}</p>
          <FormError message={problem ?? undo.error} />
          <Input
            label={chatImportsContent.undoReason}
            hint={chatImportsContent.undoReasonHint}
            placeholder={placeholders.optOutUndoReason}
            value={reason}
            maxLength={OPT_OUT_UNDO_REASON_MAX}
            onChange={(event) => setReason(event.target.value)}
            autoFocus
          />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button type="submit" isLoading={undo.isLoading}>
              {chatImportsContent.undoConfirm}
            </Button>
            <Button type="button" variant={ButtonVariant.Secondary} onClick={() => setOpen(false)}>
              {chatImportsContent.cancel}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
