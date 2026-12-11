import { cn } from "@/lib/utils";
import { PagePhotoProps } from "@/types/estate";

// One estate photo (Part B, 11 December): its tiny blurred preview, made at
// upload and sent with the page, shows at once under the photo, so a slow
// connection never shows an empty box. Two images, not a background: the
// CSP refuses inline styles. No script.
export default function PagePhoto({ src, srcSet, sizes, width, height, alt, preview, priority, className }: PagePhotoProps) {
  return (
    <span className={cn("relative block aspect-4/3 w-full overflow-hidden bg-ce2e8f0", className)}>
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- a data: address of a few hundred bytes.
        <img src={preview} alt="" aria-hidden width={width} height={height} className="absolute inset-0 size-full scale-110 object-cover blur-xl" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- next/image adds an inline style the CSP blocks; the API makes the sizes. */}
      <img
        src={src}
        srcSet={srcSet}
        sizes={sizes}
        width={width}
        height={height}
        alt={alt}
        {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
        decoding="async"
        className="relative size-full object-cover"
      />
    </span>
  );
}
