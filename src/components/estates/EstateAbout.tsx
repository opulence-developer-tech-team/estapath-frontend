import { estatesContent } from "@/resources/estates";
import { EstateAboutProps } from "@/types/estate";

// The estate's address, map link and the team's own description.
export default function EstateAbout({ estate }: EstateAboutProps) {
  const { address, mapUrl } = estate.location;

  return (
    <section aria-labelledby="estate-about" className="rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <h2 id="estate-about" className="text-c18 font-inter-700 text-c0f172a">
        {estatesContent.aboutTitle}
      </h2>
      <p className="mt-2 text-c16 whitespace-pre-line wrap-break-word text-c334155">{estate.description || estatesContent.noDescription}</p>
      {(address || mapUrl) && (
        <div className="mt-4 flex flex-col gap-1 border-t border-cf1f5f9 pt-4 sm:flex-row sm:items-center sm:justify-between">
          {address && <p className="text-c14 wrap-break-word text-c5b6b80">{address}</p>}
          {mapUrl && (
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4"
            >
              {estatesContent.openMap}
            </a>
          )}
        </div>
      )}
    </section>
  );
}
