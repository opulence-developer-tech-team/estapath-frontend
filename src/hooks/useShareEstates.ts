"use client";

import { useEffect, useRef, useState } from "react";
import { useHttp } from "@/hooks/useHttp";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { ESTATE_API } from "@/constants/estate";
import { estatePageContent } from "@/resources/estatePage";
import { placeLine } from "@/utils/format";
import { EstateShareLinks } from "@/types/estate";
import { HttpMethod } from "@/utils/enum";

const place = (link: EstateShareLinks["links"][number]) => placeLine({ area: link.area, city: link.city });

// One WhatsApp message for the links: one estate, or a numbered list (with
// the area when they share one: "what do you have in Lekki?").
export const shareMessage = (links: EstateShareLinks["links"]) => {
  if (links.length === 1) return estatePageContent.messageOne(links[0].name, place(links[0]), links[0].url);
  const areas = [...new Set(links.map((link) => link.area).filter(Boolean))];
  return [estatePageContent.messageMany(areas.length === 1 && links.every((link) => link.area) ? areas[0]! : null), ...links.map((link, index) => estatePageContent.messageLine(index + 1, link.name, place(link), link.url))].join("\n\n");
};

// "Share estate page": the API makes links that name who shared them; the
// message is copied and WhatsApp opens with it, to choose the chat.
export const useShareEstates = () => {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const snackbar = useSnackbar();
  const [lastMessage, setLastMessage] = useState<string | null>(null);
  const pending = useRef<Window | null>(null);

  // Any failure (an answer or none) closes the window opened for WhatsApp.
  useEffect(() => {
    if (!error) return;
    pending.current?.close();
    pending.current = null;
  }, [error]);

  const share = (estateIds: string[]) => {
    // Opened now, while the tap still counts as the person's own: a window
    // opened after the answer arrives is blocked on many phones.
    const opened = window.open("", "_blank");
    pending.current = opened;
    sendHttpRequest({
      requestConfig: { url: ESTATE_API.SHARES, method: HttpMethod.Post, body: { estateIds } },
      successRes: async (res) => {
        const message = shareMessage((res.data.data.share as EstateShareLinks).links);
        setLastMessage(message);
        try {
          await navigator.clipboard.writeText(message);
        } catch {
          // Copying isn't allowed everywhere; WhatsApp still gets the text.
        }
        const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
        pending.current = null;
        if (opened) {
          opened.opener = null;
          opened.location.href = url;
        } else {
          window.location.href = url;
        }
        snackbar.show({ message: estatePageContent.sharedSnack });
      },
    });
  };

  return { share, isLoading, error, lastMessage };
};
