import Spinner from "@/components/shared/Spinner";
import { MessageStateProps } from "@/types/shared";

// Where a list or panel will appear, while it loads: the same card frame,
// so nothing jumps when the content arrives.
export default function LoadingState({ message }: MessageStateProps) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff px-4 py-12 text-c14 text-c5b6b80">
      <Spinner className="size-5 text-c1a5c48" />
      {message}
    </div>
  );
}
