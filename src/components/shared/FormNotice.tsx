import { FormErrorProps } from "@/types/auth";

// A success message after a form is sent.
export default function FormNotice({ message }: FormErrorProps) {
  if (!message) return null;

  return (
    <p role="status" className="rounded-lg bg-cf0fdf4 px-3 py-2 text-sm text-c15803d">
      {message}
    </p>
  );
}
