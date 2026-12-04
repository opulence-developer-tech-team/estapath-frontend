import { MessageStateProps } from "@/types/shared";

// A list with nothing in it yet: the card frame with one plain sentence.
export default function EmptyState({ message }: MessageStateProps) {
  return <p className="rounded-c16 border border-dashed border-cd5ddd9 bg-cffffff px-4 py-10 text-center text-c14 text-c55625c">{message}</p>;
}
