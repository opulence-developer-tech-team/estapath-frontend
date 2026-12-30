"use client";

import Link from "next/link";
import { useFetchAhead } from "@/components/shell/FetchAheadProvider";
import { PageLinkProps } from "@/types/shared";
import { FetchAhead } from "@/utils/enum";

// Next's Link, fetched ahead in the order of doc 18 §B: FetchAheadProvider
// asks for the menu's screens itself, two at a time; every link on the screen
// may be fetched ahead once they are here.
export default function PageLink(props: PageLinkProps) {
  return <Link prefetch={useFetchAhead() === FetchAhead.Everything ? "auto" : false} {...props} />;
}
