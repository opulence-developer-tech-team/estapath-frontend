import { describe, expect, it } from "vitest";
import { shareMessage } from "@/hooks/useShareEstates";
import { pageSource, pageWhatsAppUrl } from "@/lib/estatePage";
import { isVideoLink } from "@/utils/propertyInfo";

const link = (name: string, area: string | undefined, code: string) => ({ estateId: code, name, area, city: "Lagos", url: `https://app.test/e/${code}?s=${code}` });

describe("isVideoLink", () => {
  it("takes https links on the allowed hosts", () => {
    for (const url of ["https://www.youtube.com/watch?v=abc", "https://youtu.be/abc", "https://www.instagram.com/reel/x", "https://www.tiktok.com/@a/video/1", "https://fb.watch/x", "https://drive.google.com/file/d/x/view"]) {
      expect(isVideoLink(url)).toBe(true);
    }
  });

  it("refuses other hosts, http, credentials, ports and look-alikes", () => {
    for (const url of ["https://vimeo.com/1", "http://www.youtube.com/watch?v=abc", "https://user:pw@youtube.com/x", "https://youtube.com:8443/x", "https://youtube.com.evil.test/x", "https://evil.test/?u=youtube.com", "javascript:alert(1)", "not a link"]) {
      expect(isVideoLink(url)).toBe(false);
    }
  });
});

describe("shareMessage", () => {
  it("names the one estate with its place and link", () => {
    const message = shareMessage([link("Palm Gardens", "Lekki", "aaaaaaaaaa")]);
    expect(message).toContain("Palm Gardens");
    expect(message).toContain("Lekki, Lagos");
    expect(message).toContain("https://app.test/e/aaaaaaaaaa?s=aaaaaaaaaa");
  });

  it("lists several, with the area when they share one", () => {
    const message = shareMessage([link("A", "Lekki", "aaaaaaaaaa"), link("B", "Lekki", "bbbbbbbbbb")]);
    expect(message).toContain("Our estates in Lekki:");
    expect(message).toMatch(/1\. A[\s\S]*2\. B/);
    expect(shareMessage([link("A", "Lekki", "aaaaaaaaaa"), link("B", "Ajah", "bbbbbbbbbb")])).not.toContain("Our estates in");
  });
});

describe("pageSource", () => {
  it("keeps only well-formed link and share codes", () => {
    expect(pageSource({ l: "Ab12345", s: "Ab12345678" })).toEqual({ l: "Ab12345", s: "Ab12345678" });
    expect(pageSource({ l: "<script>", s: ["Ab12345678", "x"], utm: "x" })).toEqual({});
  });

  it("passes the source on to the WhatsApp tap", () => {
    expect(pageWhatsAppUrl("palm-gardens", {})).toMatch(/\/public\/estate-pages\/palm-gardens\/whatsapp$/);
    expect(pageWhatsAppUrl("palm-gardens", { l: "Ab12345" })).toMatch(/whatsapp\?l=Ab12345$/);
  });
});
