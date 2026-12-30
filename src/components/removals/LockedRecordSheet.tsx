"use client";

import { SubmitEvent, useState } from "react";
import PrivatePhoto from "@/components/shared/PrivatePhoto";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import PhoneText from "@/components/shared/PhoneText";
import Sheet from "@/components/shared/Sheet";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useClearOnHide } from "@/hooks/useServerData";
import { openRecordApi, recordPhotoApi, REMOVAL_LIMITS } from "@/constants/removal";
import { placeholders } from "@/resources/placeholders";
import { removalsContent } from "@/resources/removals";
import { BuyerRemoval, LockedRecord } from "@/types/removal";
import { formText } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";

const Line = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-1">
    <dt className="text-c14 text-c5b6b80">{label}</dt>
    <dd className="text-c16 font-inter-600 wrap-break-word text-c0f172a">{children}</dd>
  </div>
);

// The locked record of a removed buyer who paid (18 §E1): opened one at a
// time, with a reason that goes in the activity log. Gone from the phone when
// it is closed or the page is left.
export default function LockedRecordSheet({ removal, day, onClose }: { removal: BuyerRemoval | null; day: (value: string) => string; onClose: () => void }) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [record, setRecord] = useState<LockedRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  useClearOnHide(() => setRecord(null));

  const open = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reason = formText(new FormData(event.currentTarget), "reason");
    if (reason.length < 5) return setFormError(removalsContent.needReason);
    setFormError(null);
    void sendHttpRequest({ requestConfig: { url: openRecordApi(removal!.id), method: HttpMethod.Post, body: { reason } }, successRes: (res) => setRecord(res.data.data.record as LockedRecord) });
  };

  return (
    <Sheet title={removalsContent.recordTitle} open={Boolean(removal)} onClose={onClose}>
      {removal && !record && (
        <form onSubmit={open} aria-label={removalsContent.recordTitle} className="flex flex-col gap-4" noValidate>
          <p className="text-c14 text-c334155">{removalsContent.recordHint}</p>
          <FormError message={formError ?? error} />
          <TextArea label={removalsContent.reason} name="reason" rows={2} maxLength={REMOVAL_LIMITS.reason} placeholder={placeholders.openRecordReason} required />
          <Button type="submit" isLoading={isLoading}>
            {removalsContent.open}
          </Button>
        </form>
      )}
      {removal && record && (
        <div className="flex flex-col gap-4">
          <dl className="flex flex-col gap-4">
            {record.name && <Line label={removalsContent.recordName}>{record.name}</Line>}
            {record.phoneE164 && (
              <Line label={removalsContent.recordPhone}>
                <PhoneText e164={record.phoneE164} />
              </Line>
            )}
            {record.senderNames.length > 0 && <Line label={removalsContent.recordSenders}>{record.senderNames.join(", ")}</Line>}
            <Line label={removalsContent.recordPhotos}>
              {record.photoIds.length === 0 ? (
                removalsContent.noPhotos
              ) : (
                <span className="flex flex-col gap-3">
                  {record.photoIds.map((id) => (
                    <PrivatePhoto key={id} url={recordPhotoApi(removal.id, id)} alt={removalsContent.photoAlt} loading={removalsContent.photoLoading} failed={removalsContent.photoFailed} />
                  ))}
                </span>
              )}
            </Line>
          </dl>
          <p className="text-c14 tabular-nums text-c5b6b80">{removalsContent.recordKept(day(record.keptUntil))}</p>
        </div>
      )}
    </Sheet>
  );
}
