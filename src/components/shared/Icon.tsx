import { cn } from "@/lib/utils";
import { IconProps } from "@/types/shared";
import { IconName } from "@/utils/enum";

// Simple 24-pixel line icons, drawn for Estapath (no icon library). They
// sit beside a word and are hidden from screen readers: the word carries
// the meaning.
const PATHS: Record<IconName, string[]> = {
  [IconName.Home]: ["M3 10.5 12 3l9 7.5", "M5 9.5V20h5v-6h4v6h5V9.5"],
  [IconName.Buyers]: ["M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1", "M16 3.5a4 4 0 0 1 0 7", "M19 14.5a5 5 0 0 1 3 4.5v1"],
  [IconName.Calendar]: ["M4 6h16v15H4z", "M4 10h16", "M8 3v5", "M16 3v5", "m9 15 2 2 4-4"],
  [IconName.Estate]: ["M3 21h18", "M5 21V8l7-5 7 5v13", "M9 21v-5h6v5", "M9 10h.01", "M15 10h.01"],
  [IconName.Megaphone]: ["M3 10v4a1 1 0 0 0 1 1h3l6 5V4L7 9H4a1 1 0 0 0-1 1Z", "M17 8a5 5 0 0 1 0 8", "M7 15l1 5h3"],
  [IconName.Team]: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"],
  [IconName.Company]: ["M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16", "M16 9h3a1 1 0 0 1 1 1v11", "M2 21h20", "M8 7h4", "M8 11h4", "M8 15h4"],
  [IconName.Activity]: ["M9 4h10", "M9 12h10", "M9 20h10", "M4 4h.01", "M4 12h.01", "M4 20h.01"],
  [IconName.Support]: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "m5.6 5.6 3.6 3.6", "m14.8 14.8 3.6 3.6", "m18.4 5.6-3.6 3.6", "m9.2 14.8-3.6 3.6"],
  [IconName.Shield]: ["M12 3 4 6v6c0 5 3.4 8.3 8 9 4.6-.7 8-4 8-9V6l-8-3Z", "m9 12 2 2 4-4"],
  [IconName.Dot]: ["M12 12h.01", "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z"],
  [IconName.Check]: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "m8 12 3 3 5-6"],
  [IconName.Cross]: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "m9 9 6 6", "m15 9-6 6"],
  [IconName.Clock]: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 7v5l3 2"],
  [IconName.Alert]: ["M10.3 4 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0Z", "M12 9v4", "M12 17h.01"],
  [IconName.Ban]: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "m5.6 5.6 12.8 12.8"],
  [IconName.UserPlus]: ["M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1", "M19 8v6", "M16 11h6"],
  [IconName.Layers]: ["m12 3 9 5-9 5-9-5 9-5Z", "m3 13 9 5 9-5"],
  [IconName.UserQuestion]: ["M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 3.5 1.1", "M17 14.5a2 2 0 1 1 2.5 1.9c-.3.1-.5.4-.5.7v.4", "M19 20h.01"],
  [IconName.ArrowRight]: ["M5 12h14", "m13 6 6 6-6 6"],
  [IconName.Money]: ["M3 7h18v10H3z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M6 10v4", "M18 10v4"],
  [IconName.Info]: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 11v5", "M12 8h.01"],
  [IconName.Trend]: ["M3 17l6-6 4 4 8-8", "M15 7h6v6"],
  [IconName.More]: ["M4 4h6v6H4z", "M14 4h6v6h-6z", "M4 14h6v6H4z", "M14 14h6v6h-6z"],
  [IconName.Plus]: ["M12 5v14", "M5 12h14"],
  [IconName.Settings]: ["M4 6h10", "M18 6h2", "M4 12h4", "M12 12h8", "M4 18h12", "M20 18h0", "M16 4v4", "M10 10v4", "M18 16v4"],
  [IconName.SignOut]: ["M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4", "M10 16l-4-4 4-4", "M6 12h10"],
  [IconName.Search]: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z", "m20 20-4.2-4.2"],
  [IconName.Back]: ["M19 12H5", "m11 6-6 6 6 6"],
  // Estapath AI's mark: a four-point spark and a small one.
  [IconName.Sparkle]: ["M10 3.5 11.9 8.6 17 10.5 11.9 12.4 10 17.5 8.1 12.4 3 10.5 8.1 8.6Z", "M18 14v6", "M15 17h6"],
  [IconName.Upload]: ["M12 15V4", "M7.5 8.5 12 4l4.5 4.5", "M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"],
  [IconName.ChevronDown]: ["m6 9 6 6 6-6"],
};

export default function Icon({ name, className }: IconProps) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5 shrink-0", className)}
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
