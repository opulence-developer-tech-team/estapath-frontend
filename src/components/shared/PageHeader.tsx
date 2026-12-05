import { PageHeaderProps } from "@/types/shared";

export default function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="mb-6">
      <h1 className="text-c24 font-inter-700 tracking-tight text-c0f172a">{title}</h1>
      {description && <p className="mt-1.5 max-w-2xl text-c16 text-c5b6b80">{description}</p>}
    </header>
  );
}
