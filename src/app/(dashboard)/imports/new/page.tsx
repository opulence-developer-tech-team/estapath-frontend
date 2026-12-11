import type { Metadata } from "next";
import { Suspense } from "react";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import NewImportForm from "@/components/imports/NewImportForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "New import" };

export default function Page() {
  return (
    <OwnerOnly>
      <Suspense>
        <NewImportForm />
      </Suspense>
    </OwnerOnly>
  );
}
