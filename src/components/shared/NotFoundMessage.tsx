import ButtonLink from "@/components/shared/ButtonLink";
import { ROUTES } from "@/constants/auth";
import { sharedContent } from "@/resources/shared";

// The words of "Page not found", the same in the app and the sign-in frame.
// The link goes to "/", which leads to Home when signed in, or to sign in.
export default function NotFoundMessage() {
  return (
    <section aria-labelledby="not-found-title" className="flex w-full max-w-md flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-6 shadow-card">
      <p className="text-c14 font-inter-600 tabular-nums text-c5b6b80">404</p>
      <h1 id="not-found-title" className="text-c24 font-inter-700 tracking-tight text-c0f172a">
        {sharedContent.notFoundTitle}
      </h1>
      <p className="text-c16 text-c334155">{sharedContent.notFoundText}</p>
      <p className="text-c14 text-c5b6b80">{sharedContent.notFoundHint}</p>
      <ButtonLink href={ROUTES.HOME} className="mt-2 sm:self-start">
        {sharedContent.goHome}
      </ButtonLink>
    </section>
  );
}
