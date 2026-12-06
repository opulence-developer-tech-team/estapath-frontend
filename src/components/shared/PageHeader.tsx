import { PageHeaderProps } from "@/types/shared";

// UI-M type scale: the page title is 24 px on phones and tablets and 30 px
// on a desktop; the description is body large. 8 px grid spacing.
export default function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="mb-6">
      <h1 className="text-headline-s font-inter-700 text-c0f172a lg:text-c30 lg:tracking-tight">{title}</h1>
      {description && <p className="mt-2 max-w-2xl text-body-l text-c5b6b80">{description}</p>}
    </header>
  );
}
