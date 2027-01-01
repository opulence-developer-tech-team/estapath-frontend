import ButtonLink from "@/components/shared/ButtonLink";
import PageHeader from "@/components/shared/PageHeader";
import Link from "@/components/shared/PageLink";
import { ROUTES } from "@/constants/auth";
import { newImportPage } from "@/constants/import";
import { setupContent } from "@/resources/setup";
import { SetupReadyProps } from "@/types/setup";
import { ButtonVariant } from "@/utils/enum";
import { firstPaymentAction } from "@/utils/setup";

const LINK = "inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4";

// After the last step: the way to the first payment, which is what the hour
// is about.
export default function SetupReady({ setup }: SetupReadyProps) {
  const action = firstPaymentAction(setup.firstPayment);
  return (
    <div className="max-w-2xl">
      <PageHeader title={setupContent.ready(setup.estate!.name)} description={setupContent.readyDescription} />
      <section aria-labelledby="setup-next" className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
        <div>
          <h2 id="setup-next" className="text-c18 font-inter-700 text-c0f172a">
            {setupContent.nextTitle}
          </h2>
          <p className="mt-1 text-c14 text-c5b6b80">{setupContent.nextDescription}</p>
        </div>
        {action.for && <p className="text-c14 font-inter-600 text-c0f172a">{setupContent.forBuyer(action.for)}</p>}
        <ButtonLink href={action.href}>{action.label}</ButtonLink>
        <ButtonLink href={newImportPage(setup.estate!.id)} variant={ButtonVariant.Secondary}>
          {setupContent.haveSheet}
        </ButtonLink>
      </section>
      <div className="mt-3 flex flex-col">
        <Link href={ROUTES.ESTATE_NEW} className={LINK}>
          {setupContent.anotherEstate}
        </Link>
        <Link href={ROUTES.DASHBOARD} className={LINK}>
          {setupContent.goHome}
        </Link>
      </div>
    </div>
  );
}
