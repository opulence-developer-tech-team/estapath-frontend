import { PageHeaderProps } from "@/types/shared";

export default function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-c0f172a">{title}</h1>
      {description && <p className="mt-1 text-sm text-c64748b">{description}</p>}
    </header>
  );
}
