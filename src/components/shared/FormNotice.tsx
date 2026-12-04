import { FormErrorProps } from "@/types/auth";

// A success message after a form is sent.
export default function FormNotice({ message }: FormErrorProps) {
  if (!message) return null;

  return (
    <p role="status" className="rounded-c12 border border-c17643a/30 bg-ce3f4e8 px-4 py-3 text-c14 font-inter-500 text-c17643a">
      {message}
    </p>
  );
}
