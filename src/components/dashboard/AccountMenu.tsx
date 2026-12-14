"use client";

import { useEffect, useId, useRef, useState } from "react";
import { sharedContent } from "@/resources/shared";
import { AccountMenuProps } from "@/types/dashboard";
import { initials } from "@/utils/format";
import { useHydrated } from "@/hooks/useHydrated";

// Phones: the signed-in person's initials open a small menu with their name,
// email and Sign out, so the header has room for the company and role.
// Closes on Escape, on a tap outside, and after choosing.
export default function AccountMenu({ user, onSignOut, isSigningOut }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  // Doc 10 §8: needs the scripts; disabled until they run.
  const hydrated = useHydrated();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | TouchEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label={sharedContent.accountMenu(initials(user))}
        aria-expanded={open}
        aria-controls={menuId}
        disabled={!hydrated}
        onClick={() => setOpen((value) => !value)}
        className="grid size-12 place-items-center rounded-full border border-ce2e8f0 bg-ce6f0ec text-c14 font-inter-700 text-c1a5c48 hover:border-c1a5c48 disabled:opacity-60"
      >
        {initials(user)}
      </button>
      {open && (
        <div id={menuId} className="absolute top-full right-0 z-40 mt-2 w-64 rounded-c12 border border-ce2e8f0 bg-cffffff p-2 shadow-raised">
          <div className="border-b border-cf1f5f9 px-3 pt-2 pb-3">
            <p className="truncate text-c14 font-inter-600 text-c0f172a">
              {user.firstName} {user.lastName}
            </p>
            <p className="truncate text-c14 text-c5b6b80">{user.email}</p>
          </div>
          <button
            type="button"
            disabled={isSigningOut}
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="mt-1 flex h-12 w-full items-center rounded-c12 px-4 text-left text-c16 font-inter-600 text-cb42318 hover:bg-cfdeceb"
          >
            {sharedContent.signOut}
          </button>
        </div>
      )}
    </div>
  );
}
