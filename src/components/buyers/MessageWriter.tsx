"use client";

import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import MessagePanel from "@/components/today/MessagePanel";
import SentSheet from "@/components/today/SentSheet";
import { useOpenRow } from "@/hooks/useOpenRow";
import { todayContent } from "@/resources/today";
import { messageOpening } from "@/resources/messagesCard";
import { MessageWriterProps } from "@/types/buyer";

const Panel = ({ buyer, onAsk }: Pick<MessageWriterProps, "buyer" | "onAsk">) => {
  const state = useOpenRow(buyer.id);
  if (!state.data) return state.error ? <FormError message={state.error} /> : <LoadingState message={messageOpening.opening} />;
  if (!state.data.message) return <p className="text-c16 text-c334155">{todayContent.noMessage}</p>;
  return <MessagePanel buyer={{ id: buyer.id, name: buyer.name }} message={state.data.message} state={state} onAsk={onAsk} />;
};

// The message box and its "Did you send it?", in scripts of their own that
// the buyer's page loads when one of them is asked for (MessageCard). They
// come together: the question must be able to open while the phone is offline.
export default function MessageWriter({ buyer, writing, asked, onAsk, onClose, onAnswered }: MessageWriterProps) {
  return (
    <>
      {writing && <Panel buyer={buyer} onAsk={onAsk} />}
      <SentSheet question={asked} onClose={onClose} onAnswered={onAnswered} />
    </>
  );
}
