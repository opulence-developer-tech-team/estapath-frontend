import Link from "next/link";
import { sharedContent } from "@/resources/shared";
import { AppLogoProps } from "@/types/shared";

export default function AppLogo({ href = "/" }: AppLogoProps) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-lg font-semibold text-c0f172a">
      <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-c0f766e text-sm text-cffffff">
        E
      </span>
      {sharedContent.appName}
    </Link>
  );
}
