import { FormErrorProps } from "@/types/auth";

export default function FormError({ message }: FormErrorProps) {
  if (!message) return null;

  return (
    <p role="alert" className="rounded-lg bg-cfef2f2 px-3 py-2 text-sm text-cdc2626">
      {message}
    </p>
  );
}
