import { MessageStateProps } from "@/types/shared";

// A list with nothing in it yet: the card frame with one plain sentence.
export default function EmptyState({ message }: MessageStateProps) {
  return <p className="rounded-c12 border border-dashed border-ce2e8f0 bg-cffffff px-4 py-10 text-center text-c14 text-c5b6b80">{message}</p>;
}
