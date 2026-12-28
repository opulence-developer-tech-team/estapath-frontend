import { Page } from "@playwright/test";

// A stand-in for the phone's share sheet, for headless Chromium, which has
// none. That a file arrives in WhatsApp itself is not proved by it.

// What the phone does with a file: takes it, or is closed without sending.
export const withShareSheet = (page: Page) =>
  page.addInitScript(() => {
    const phone = window as unknown as { shared: { name: string; type: string; size: number }[]; cancels: boolean };
    phone.shared = [];
    phone.cancels = false;
    navigator.canShare = (data) => Boolean(data?.files?.length);
    navigator.share = async (data) => {
      if (phone.cancels) throw new DOMException("Share canceled", "AbortError");
      phone.shared.push(...(data?.files ?? []).map(({ name, type, size }) => ({ name, type, size })));
    };
  });
export const shared = (page: Page) => page.evaluate(() => (window as unknown as { shared: { name: string; type: string; size: number }[] }).shared);

// The links to WhatsApp are noted, not followed.
export const withoutLeaving = (page: Page) =>
  page.addInitScript(() => {
    const phone = window as unknown as { links: string[] };
    phone.links = [];
    window.addEventListener("click", (event) => {
      const link = (event.target as HTMLElement).closest?.("a[href^='https://wa.me/'], a[href^='sms:']") as HTMLAnchorElement | null;
      if (!link || event.defaultPrevented) return;
      event.preventDefault();
      phone.links.push(link.href);
    });
  });
