import Spinner from "@/components/shared/Spinner";
import { MessageStateProps } from "@/types/shared";

// Where a list or panel will appear, while it loads: the same card frame,
// so nothing jumps when the content arrives.
export default function LoadingState({ message }: MessageStateProps) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 rounded-c16 border border-cd5ddd9 bg-cffffff px-4 py-12 text-c14 text-c55625c">
      <Spinner className="size-5 text-c1a5c48" />
      {message}
    </div>
  );
}
