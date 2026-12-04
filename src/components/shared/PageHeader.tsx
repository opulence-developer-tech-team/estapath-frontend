import { PageHeaderProps } from "@/types/shared";

export default function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="mb-6">
      <h1 className="text-c24 font-inter-700 tracking-tight text-c13201b">{title}</h1>
      {description && <p className="mt-1.5 max-w-2xl text-c16 text-c55625c">{description}</p>}
    </header>
  );
}
