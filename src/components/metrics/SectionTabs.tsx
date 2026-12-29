import Link from "@/components/shared/PageLink";
import { performancePage } from "@/constants/metrics";
import { metricsContent } from "@/resources/metrics";
import { SectionTabsProps } from "@/types/metrics";
import { cn } from "@/lib/utils";

// Each section is its own address, with the same dates (16 §11.1). They wrap:
// nothing scrolls sideways.
export default function SectionTabs({ sections, section, filters }: SectionTabsProps) {
  if (sections.length < 2) return null;
  return (
    <nav aria-label={metricsContent.sectionsLabel}>
      <ul className="flex flex-wrap gap-2">
        {sections.map((item) => (
          <li key={item}>
            <Link
              href={performancePage(item, filters)}
              aria-current={item === section ? "page" : undefined}
              className={cn(
                "inline-flex min-h-12 items-center rounded-full border px-4 text-c14 font-inter-600",
                item === section ? "border-c1a5c48 bg-c1a5c48 text-cffffff" : "border-c7c8ba1 bg-cffffff text-c334155 hover:bg-cf1f5f9"
              )}
            >
              {metricsContent.sections[item]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
