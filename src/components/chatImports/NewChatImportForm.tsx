"use client";

import { SubmitEvent, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import TextArea from "@/components/shared/TextArea";
import { useBuyer } from "@/hooks/useBuyer";
import { useHttp } from "@/hooks/useHttp";
import { buyerPage } from "@/constants/buyer";
import { CHAT_ACCEPT, CHAT_IMPORT_API, CHAT_MAX_BYTES, CHAT_PASTE_MAX, chatImportPage, importedMessagesPage } from "@/constants/chatImport";
import { UPLOAD_TIMEOUT_MS } from "@/constants/import";
import { chatImportsContent } from "@/resources/chatImports";
import { placeholders } from "@/resources/placeholders";
import { ChatImportAnswer } from "@/types/chatImport";
import { ChatImportWay, HttpMethod, LoadingShape } from "@/utils/enum";

const MB = 1024 * 1024;
const OCTET = { "Content-Type": "application/octet-stream" };

// /buyers/[id]/chat-import: step 1, the exported file or the pasted chat.
// Nothing but the import's preview is saved; who is who comes next.
export default function NewChatImportForm() {
  const router = useRouter();
  const { id, buyer, error } = useBuyer();
  const upload = useHttp();
  const [way, setWay] = useState(ChatImportWay.File);
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [already, setAlready] = useState(false);

  if (!buyer) return error ? <FormError message={error} /> : <LoadingState message={chatImportsContent.loading} shape={LoadingShape.Form} />;

  const ready = way === ChatImportWay.File ? Boolean(file) : text.trim().length > 0;

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProblem(null);
    setAlready(false);
    if (!ready) return setProblem(chatImportsContent.chooseFirst);
    if (way === ChatImportWay.File && file && file.size > CHAT_MAX_BYTES) return setProblem(chatImportsContent.tooBig(CHAT_MAX_BYTES / MB));
    if (way === ChatImportWay.Paste && text.length > CHAT_PASTE_MAX) return setProblem(chatImportsContent.pasteTooLong);
    let created: string | null = null;
    await upload.sendHttpRequest({
      requestConfig:
        way === ChatImportWay.File && file
          ? { url: CHAT_IMPORT_API.IMPORTS, method: HttpMethod.Post, params: { buyerId: id, name: file.name.slice(0, 200) }, body: file, headers: OCTET, timeout: UPLOAD_TIMEOUT_MS }
          : { url: CHAT_IMPORT_API.PASTE, method: HttpMethod.Post, body: { buyerId: id, text } },
      successRes: (res) => {
        created = (res.data.data as ChatImportAnswer).chatImport.id;
      },
      // "Already imported": offer the buyer's messages.
      errorRes: (res) => {
        if (res.status === 409) setAlready(true);
      },
    });
    if (created) router.push(chatImportPage(id, created));
  };

  return (
    <>
      <Link href={buyerPage(id)} className="mb-3 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {chatImportsContent.back}
      </Link>
      <PageHeader title={chatImportsContent.addTitle} description={chatImportsContent.addDescription(buyer.name)} />
      <form onSubmit={handleSubmit} aria-label={chatImportsContent.addTitle} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
        <FormError message={problem ?? upload.error} />
        {already && (
          <Link href={importedMessagesPage(id)} className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
            {chatImportsContent.openEarlier}
          </Link>
        )}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-c14 font-inter-500 text-c0f172a">{chatImportsContent.way}</legend>
          {[
            [ChatImportWay.File, chatImportsContent.wayFile],
            [ChatImportWay.Paste, chatImportsContent.wayPaste],
          ].map(([value, label]) => (
            <label key={value} className="flex min-h-12 items-center gap-3 text-c16 text-c0f172a">
              <input type="radio" name="way" value={value} checked={way === value} onChange={() => setWay(value as ChatImportWay)} className="size-5 accent-c5b21b6" />
              {label}
            </label>
          ))}
        </fieldset>
        {way === ChatImportWay.File ? (
          <div className="flex flex-col gap-2">
            <label htmlFor="chat-file" className="text-c14 font-inter-500 text-c0f172a">
              {chatImportsContent.fileLabel}
            </label>
            <input
              id="chat-file"
              type="file"
              accept={CHAT_ACCEPT}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              aria-describedby="chat-file-hint"
              className="min-h-12 w-full rounded-c12 border border-c7c8ba1 bg-cffffff p-2 text-c14 text-c0f172a file:mr-3 file:min-h-10 file:rounded-c10 file:border-0 file:bg-cf5f3ff file:px-3 file:font-inter-600 file:text-c5b21b6"
            />
            <p id="chat-file-hint" className="text-c14 text-c5b6b80">
              {chatImportsContent.fileHint(CHAT_MAX_BYTES / MB)}
            </p>
            <p className="text-c14 text-c334155">{chatImportsContent.howIphone}</p>
            <p className="text-c14 text-c334155">{chatImportsContent.howAndroid}</p>
          </div>
        ) : (
          <TextArea
            label={chatImportsContent.pasteLabel}
            hint={chatImportsContent.pasteHint}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={CHAT_PASTE_MAX}
            rows={8}
            placeholder={placeholders.chatPaste}
          />
        )}
        {upload.isLoading && (
          <p role="status" className="text-c14 font-inter-600 text-c0f172a">
            {chatImportsContent.reading}
          </p>
        )}
        <Button type="submit" isLoading={upload.isLoading} disabled={!ready} className="self-start bg-c5b21b6 hover:bg-c5b21b6/90">
          {chatImportsContent.continue}
        </Button>
        {!ready && <p className="text-c14 text-c5b6b80">{chatImportsContent.chooseFirst}</p>}
      </form>
    </>
  );
}
