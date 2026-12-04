import { estatesContent } from "@/resources/estates";
import { EstateAboutProps } from "@/types/estate";

// The estate's address, map link and the team's own description.
export default function EstateAbout({ estate }: EstateAboutProps) {
  const { address, mapUrl } = estate.location;

  return (
    <section aria-labelledby="estate-about" className="rounded-c16 border border-cd5ddd9 bg-cffffff p-4 shadow-card sm:p-6">
      <h2 id="estate-about" className="text-c18 font-inter-700 text-c13201b">
        {estatesContent.aboutTitle}
      </h2>
      <p className="mt-2 text-c16 whitespace-pre-line break-words text-c33413b">{estate.description || estatesContent.noDescription}</p>
      {(address || mapUrl) && (
        <div className="mt-4 flex flex-col gap-1 border-t border-ce7ece9 pt-4 sm:flex-row sm:items-center sm:justify-between">
          {address && <p className="text-c14 break-words text-c55625c">{address}</p>}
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
