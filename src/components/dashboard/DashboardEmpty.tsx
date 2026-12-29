import Link from "@/components/shared/PageLink";
import Icon from "@/components/shared/Icon";
import { dashboardContent } from "@/resources/dashboard";
import { DashboardEmptyProps } from "@/types/dashboard";
import { IconName } from "@/utils/enum";

// A new organisation (or a rep with no buyers yet): what to do first.
export default function DashboardEmpty({ isOwner }: DashboardEmptyProps) {
  const steps = isOwner ? dashboardContent.ownerSteps : dashboardContent.repSteps;
  return (
    <section aria-labelledby="dashboard-empty" className="rounded-c12 border border-ce2e8f0 bg-cffffff p-6 shadow-card">
      <h2 id="dashboard-empty" className="text-c18 font-inter-700 text-c0f172a">
        {dashboardContent.emptyTitle}
      </h2>
      <p className="mt-1 max-w-prose text-c14 text-c5b6b80">{isOwner ? dashboardContent.emptyOwner : dashboardContent.emptyRep}</p>
      <ul className="mt-5 grid gap-3 md:grid-cols-3">
        {steps.map((step) => (
          <li key={step.href}>
            <Link
              href={step.href}
              className="group flex h-full items-start gap-3 rounded-c12 border border-ce2e8f0 p-4 transition-colors hover:border-c1a5c48 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ce6f0ec"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-c16 font-inter-600 text-c0f172a">{step.title}</span>
                <span className="mt-1 block text-c14 text-c5b6b80">{step.description}</span>
              </span>
              <Icon name={IconName.ArrowRight} className="mt-0.5 text-c1a5c48 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
