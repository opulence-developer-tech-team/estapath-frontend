import { publicPageContent } from "@/resources/estatePage";
import { sharedContent } from "@/resources/shared";
import { LOGO } from "@/constants/logo";

// The estate page when the page itself is gone (unpublished, archived,
// never existed: the same words for each), or when it couldn't be loaded.
export default function PageUnavailable({ gone = false }: { gone?: boolean }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-cf8fafc px-4 py-10">
      <section aria-labelledby="page-unavailable-title" className="flex w-full max-w-md flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-6 shadow-card">
        {/* eslint-disable-next-line @next/next/no-img-element -- the plain logo; next/image adds an inline style the CSP blocks. */}
        <img src={LOGO.horizontal.src} alt={sharedContent.appName} width={Math.round(32 * LOGO.horizontal.ratio)} height={32} className="mb-2" />
        <h1 id="page-unavailable-title" className="text-c24 font-inter-700 tracking-tight text-c0f172a">
          {gone ? publicPageContent.notAvailableTitle : sharedContent.serviceUnavailable}
        </h1>
        <p className="text-c16 text-c334155">{gone ? publicPageContent.notAvailable : publicPageContent.tryAgain}</p>
      </section>
    </main>
  );
}
