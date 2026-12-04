import Link from "next/link";
import { cn } from "@/lib/utils";
import { sharedContent } from "@/resources/shared";
import { AppLogoProps } from "@/types/shared";

// The mark: a green tile with a warm accent path (the one accent colour).
export default function AppLogo({ href = "/", onDark = false }: AppLogoProps) {
  return (
    <Link
      href={href}
      className={cn("inline-flex min-h-11 items-center gap-2.5 text-c20 font-inter-700 tracking-tight", onDark ? "text-cffffff" : "text-c13201b")}
    >
      <span aria-hidden className={cn("relative grid size-9 place-items-center rounded-c10 text-c16", onDark ? "bg-cffffff text-c1a5c48" : "bg-c1a5c48 text-cffffff")}>
        E
        <span className="absolute -right-1 -bottom-1 size-3 rounded-full border-2 border-current bg-ca24b0b" />
      </span>
      {sharedContent.appName}
    </Link>
  );
}
