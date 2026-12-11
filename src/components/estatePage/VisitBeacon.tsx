"use client";

import { useEffect } from "react";

// Pages already counted in this tab: React runs effects twice in
// development, and a visit is one visit.
const counted = new Set<string>();

// Counts the visit from the buyer's browser, after the page is shown. Link
// preview robots don't run scripts, so a link pasted into a chat isn't a visit.
// The address comes from the server page, so this script imports nothing else (Part B).
export default function VisitBeacon({ url, source }: { url: string; source: { l?: string; s?: string } }) {
  useEffect(() => {
    const key = `${url}?${source.l ?? ""}&${source.s ?? ""}`;
    if (counted.has(key)) return;
    counted.add(key);
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(source),
      credentials: "omit",
      keepalive: true,
    }).catch(() => {
      // A lost count never troubles the buyer.
    });
  }, [url, source]);
  return null;
}
