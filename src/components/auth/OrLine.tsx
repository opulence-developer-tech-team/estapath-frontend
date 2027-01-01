import { googleContent } from "@/resources/googleSignIn";

// "or", between Google and the email form.
export default function OrLine() {
  return (
    <p className="my-5 flex items-center gap-3 text-c14 text-c5b6b80 before:h-px before:flex-1 before:bg-ce2e8f0 after:h-px after:flex-1 after:bg-ce2e8f0">{googleContent.or}</p>
  );
}
