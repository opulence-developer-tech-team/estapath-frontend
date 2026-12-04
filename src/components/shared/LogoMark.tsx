import { LogoMarkProps } from "@/types/shared";

// The Estapath mark: a path (amber, the accent) leading to a house (green).
// Drawn on a 32-unit grid with thick round strokes so it still reads at
// 24 px. On dark backgrounds the house is white and the path a lighter amber.
// The same drawing, on a green tile, is the favicon and app icon
// (src/app/icon.svg).
export default function LogoMark({ size = 32, onDark = false }: LogoMarkProps) {
  const house = onDark ? "var(--color-cffffff)" : "var(--color-c1a5c48)";
  const path = onDark ? "var(--color-cf3a64b)" : "var(--color-ca24b0b)";
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={3}
      className="shrink-0"
    >
      <path d="M8 14.5 19.5 4.5l11 10" stroke={house} />
      <path d="M11.5 12v12.5h4M23.5 24.5h4V12" stroke={house} />
      <path d="M2 29.5c7 0 10.5-1.5 13.5-3.2 1.8-1 3-1.8 4.5-1.8" stroke={path} />
    </svg>
  );
}
