"use client";

import { ChangeEvent, useId, useRef, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import StatusBadge from "@/components/shared/StatusBadge";
import EstatePhotoImage from "@/components/propertyInfo/EstatePhotoImage";
import axios, { isAxiosError, isTimeout } from "@/lib/axios";
import { IDEMPOTENCY_HEADER } from "@/constants/sale";
import { newIdempotencyKey, requestSignature } from "@/utils/idempotency";
import { placeholders } from "@/resources/placeholders";
import { sharedContent } from "@/resources/shared";
import { ESTATE_API, PHOTO_ACCEPT, PHOTO_LIMIT, PHOTO_MAX_BYTES } from "@/constants/estate";
import { editorContent, PHOTO_KIND_LABELS, propertyInfoContent, SECTION_LABELS } from "@/resources/propertyInfo";
import { ApiResponseBody } from "@/types/http";
import { PhotoEditorProps, PublicEstatePhoto } from "@/types/propertyInfo";
import { editorAnchor } from "@/utils/propertyInfo";
import { BadgeTone, ButtonVariant, PhotoKind } from "@/utils/enum";

const KIND_OPTIONS = (Object.keys(PHOTO_KIND_LABELS) as PhotoKind[]).map((value) => ({ value, label: PHOTO_KIND_LABELS[value] }));

// The draft's photos: uploaded as soon as they are chosen (the API checks
// each file, removes its metadata and makes the sizes), then captioned,
// labelled and put in order here. The first is the cover.
export default function PhotoEditor({ estateId, photos, onChange }: PhotoEditorProps) {
  const inputId = useId();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const move = (index: number, by: number) => {
    const next = [...photos];
    const [photo] = next.splice(index, 1);
    next.splice(index + by, 0, photo);
    onChange(next);
  };
  const setPhoto = (index: number, patch: Partial<PhotoEditorProps["photos"][number]>) => onChange(photos.map((photo, at) => (at === index ? { ...photo, ...patch } : photo)));

  // One at a time, so a slow connection shows steady progress; each photo
  // joins the list as soon as it is in.
  // One key per photo: choosing the same photo again after no answer gets
  // the photo saved the first time, never a second copy (A1).
  const photoKeys = useRef(new Map<string, string>());

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    setProblem(null);
    const room = PHOTO_LIMIT - photos.length;
    if (files.length > room) setProblem(editorContent.photoLimit(PHOTO_LIMIT));
    const chosen = files.slice(0, Math.max(room, 0));
    let current = photos;
    for (const [index, file] of chosen.entries()) {
      setProgress({ done: index + 1, total: chosen.length });
      if (file.size > PHOTO_MAX_BYTES) {
        setProblem(editorContent.photoTooBig(file.name));
        continue;
      }
      let added: PublicEstatePhoto | null = null;
      const signature = requestSignature("POST", `${ESTATE_API.PHOTOS}?estateId=${estateId}`, file);
      if (!photoKeys.current.has(signature)) photoKeys.current.set(signature, newIdempotencyKey());
      try {
        const res = await axios.post<ApiResponseBody<{ photo: PublicEstatePhoto }>>(`/api/v1${ESTATE_API.PHOTOS}`, file, {
          params: { estateId },
          headers: { "Content-Type": file.type || "application/octet-stream", [IDEMPOTENCY_HEADER]: photoKeys.current.get(signature)! },
          // A large photo on a slow connection takes a while.
          timeout: 120000,
        });
        added = res.data.data.photo;
        photoKeys.current.delete(signature);
      } catch (error) {
        const said = isAxiosError<{ description?: string }>(error) ? error.response?.data?.description : undefined;
        setProblem(said ? `${file.name}: ${said}` : isTimeout(error) ? `${file.name}: ${sharedContent.maybeSavedPhoto}` : sharedContent.networkError);
      }
      if (added && !current.some((photo) => photo.photoId === added.id)) {
        current = [...current, { photoId: added.id, caption: "", kind: PhotoKind.Site }];
        onChange(current);
      }
    }
    setProgress(null);
  };

  return (
    <fieldset id={editorAnchor("photos")} className="flex scroll-mt-24 flex-col gap-3 border-t border-cf1f5f9 pt-5">
      <legend className="text-c16 font-inter-700 text-c0f172a">{SECTION_LABELS.photos}</legend>
      <p className="-mt-1 text-c14 text-c5b6b80">{editorContent.photosHint}</p>
      {photos.length > 0 && (
        <ol className="flex flex-col gap-3">
          {photos.map((photo, index) => (
            // The group is inside the list item: a list item with its own role breaks the list (axe).
            <li key={photo.photoId}>
              <div role="group" aria-label={editorContent.photoRow(index + 1)} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-3 sm:flex-row sm:p-4">
                <EstatePhotoImage id={photo.photoId} alt={editorContent.photoAlt(index + 1, photo.caption)} className="aspect-[4/3] w-full shrink-0 rounded-c10 sm:w-40" />
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-c14 font-inter-600 text-c334155">
                      {editorContent.photoRow(index + 1)}
                      {index === 0 && <StatusBadge label={editorContent.cover} tone={BadgeTone.Good} />}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      <button type="button" disabled={index === 0} onClick={() => move(index, -1)} className="inline-flex min-h-11 items-center px-2 text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4 disabled:text-c7c8ba1 disabled:no-underline">
                        {editorContent.moveUp}
                      </button>
                      <button type="button" disabled={index === photos.length - 1} onClick={() => move(index, 1)} className="inline-flex min-h-11 items-center px-2 text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4 disabled:text-c7c8ba1 disabled:no-underline">
                        {editorContent.moveDown}
                      </button>
                      <button type="button" onClick={() => onChange(photos.filter((_, at) => at !== index))} className="inline-flex min-h-11 items-center px-2 text-c14 font-inter-600 text-cb42318 underline underline-offset-4">
                        {propertyInfoContent.remove}
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
                    <Select label={editorContent.photoKind} value={photo.kind} onChange={(event) => setPhoto(index, { kind: event.target.value as PhotoKind })} options={KIND_OPTIONS} />
                    <Input label={editorContent.caption} placeholder={placeholders.photoCaption} value={photo.caption} onChange={(event) => setPhoto(index, { caption: event.target.value })} maxLength={140} />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <FormError message={problem} />
      {photos.length < PHOTO_LIMIT && (
        <div className="flex flex-col gap-1">
          <label htmlFor={inputId} className="sr-only">
            {editorContent.uploadPhotos}
          </label>
          <input id={inputId} type="file" accept={PHOTO_ACCEPT} multiple onChange={choose} disabled={Boolean(progress)} className="sr-only" aria-describedby={`${inputId}-hint`} />
          <Button
            variant={ButtonVariant.Secondary}
            className="self-start"
            isLoading={Boolean(progress)}
            onClick={() => document.getElementById(inputId)?.click()}
          >
            {progress ? editorContent.uploading(progress.done, progress.total) : editorContent.uploadPhotos}
          </Button>
          <p id={`${inputId}-hint`} className="text-c14 text-c5b6b80">
            {editorContent.photoTypes}
          </p>
        </div>
      )}
    </fieldset>
  );
}
