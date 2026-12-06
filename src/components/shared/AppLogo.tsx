import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { LOGO } from "@/constants/logo";
import { sharedContent } from "@/resources/shared";
import { AppLogoProps } from "@/types/shared";

// The Estapath logo (generated from the owner's master by
// scripts/build-icons.mjs; docs/design/logo/README.md says which file goes
// where). onDark: the all-white version, for the dark slate or brand green.
// compact: under 400 px only the symbol shows, so a phone header has room.
// The link is named "Estapath" for screen readers either way.
export default function AppLogo({ href = "/", onDark = false, compact = false, height = 32 }: AppLogoProps) {
  const horizontal = onDark ? LOGO.horizontal.white : LOGO.horizontal.src;
  const symbol = onDark ? LOGO.symbol.white : LOGO.symbol.src;
  return (
    <Link href={href} aria-label={sharedContent.appName} className="inline-flex min-h-12 min-w-12 shrink-0 items-center">
      <Image
        src={horizontal}
        alt=""
        width={Math.round(height * LOGO.horizontal.ratio)}
        height={height}
        unoptimized
        priority
        className={cn(compact && "max-[399px]:hidden")}
      />
      {compact && <Image src={symbol} alt="" width={Math.round(height * LOGO.symbol.ratio)} height={height} unoptimized priority className="min-[400px]:hidden" />}
    </Link>
  );
}
