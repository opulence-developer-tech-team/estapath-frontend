"use client";

import Link from "next/link";
import { useFetchAhead } from "@/components/shell/FetchAheadProvider";
import { PageLinkProps } from "@/types/shared";
import { FetchAhead } from "@/utils/enum";

// Next's Link, fetched ahead in the order of doc 18 §B: `menu` links first,
// every other link once the menu's screens are here.
export default function PageLink({ menu = false, ...props }: PageLinkProps) {
  const phase = useFetchAhead();
  const ahead = phase === FetchAhead.Everything || (menu && phase === FetchAhead.Menu);
  return <Link prefetch={ahead ? "auto" : false} {...props} />;
}
