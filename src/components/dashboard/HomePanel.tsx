"use client";

import Link from "next/link";
import { useSelector } from "react-redux";
import PageHeader from "@/components/shared/PageHeader";
import { dashboardContent } from "@/resources/dashboard";
import { RootState } from "@/store/redux";
import { Role } from "@/utils/enum";

// Phase 1 home: what to do next, by role. Estates, buyers and payments
// replace this in later phases.
export default function HomePanel() {
  const user = useSelector((state: RootState) => state.auth.user)!;
  const isOwner = user.role === Role.OwnerAdmin;
  const steps = isOwner ? dashboardContent.ownerSteps : dashboardContent.repSteps;

  return (
    <>
      <PageHeader
        title={dashboardContent.greeting(user.firstName)}
        description={isOwner ? dashboardContent.ownerIntro : dashboardContent.repIntro}
      />
      <ul className="grid gap-3 sm:grid-cols-2">
        {steps.map((step) => (
          <li key={step.href}>
            <Link
              href={step.href}
              className="block rounded-xl border border-ce2e8f0 bg-cffffff p-4 transition-colors hover:border-c0f766e"
            >
              <p className="font-medium">{step.title}</p>
              <p className="mt-1 text-sm text-c64748b">{step.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
