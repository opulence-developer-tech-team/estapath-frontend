import { FormErrorProps } from "@/types/auth";

export default function FormError({ message }: FormErrorProps) {
  if (!message) return null;

  return (
    <p role="alert" className="rounded-c12 border border-cb42318/30 bg-cfdeceb px-4 py-3 text-c14 font-inter-500 text-cb42318">
      {message}
    </p>
  );
}
