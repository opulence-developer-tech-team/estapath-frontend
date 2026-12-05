import Link from "next/link";
import { cn } from "@/lib/utils";
import LogoMark from "@/components/shared/LogoMark";
import { sharedContent } from "@/resources/shared";
import { AppLogoProps } from "@/types/shared";

// The mark and the name. compact: on screens under 400 px only the mark
// shows (the name stays for screen readers), so a phone header has room.
export default function AppLogo({ href = "/", onDark = false, compact = false }: AppLogoProps) {
  return (
    <Link
      href={href}
      className={cn("inline-flex min-h-11 items-center gap-2 text-c20 font-inter-700 tracking-tight", onDark ? "text-cffffff" : "text-c0f172a")}
    >
      <LogoMark size={32} onDark={onDark} />
      <span className={cn(compact && "max-[399px]:sr-only")}>{sharedContent.appName}</span>
    </Link>
  );
}
