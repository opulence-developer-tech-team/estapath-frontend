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
      <section aria-labelledby="next-steps" className="flex flex-col gap-3">
        <h2 id="next-steps" className="text-c18 font-inter-700 text-c13201b">
          {dashboardContent.nextSteps}
        </h2>
        <ol className="grid gap-3 md:grid-cols-2">
          {steps.map((step, index) => (
            <li key={step.href}>
              <Link
                href={step.href}
                className="group flex h-full items-start gap-4 rounded-c16 border border-cd5ddd9 bg-cffffff p-5 shadow-card transition-colors hover:border-c1a5c48"
              >
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-ce6f0ec text-c14 font-inter-700 text-c1a5c48 tabular-nums">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-c16 font-inter-600 text-c13201b">{step.title}</span>
                  <span className="mt-1 block text-c14 text-c55625c">{step.description}</span>
                </span>
                <span aria-hidden className="self-center text-c20 text-c1a5c48 transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
      <section className="mt-8 rounded-c16 border border-cf3d58a/70 bg-cfdf1e6 p-5">
        <h2 className="text-c16 font-inter-700 text-ca24b0b">{dashboardContent.comingTitle}</h2>
        <p className="mt-1 text-c14 text-c33413b">{dashboardContent.comingText}</p>
      </section>
    </>
  );
}
