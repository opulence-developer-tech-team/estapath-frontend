import { WAITING_MARKS_KEY } from "@/constants/groupDay";
import { WaitingMark } from "@/types/groupDay";

// Marks tapped at the gate and not saved yet, kept on this phone so that a
// lost signal or a closed page loses none (17 §B4). One for each buyer: a
// later tap takes the place of one still waiting. Ids and times only.
const NONE: WaitingMark[] = [];
const listeners = new Set<() => void>();
let raw: string | null = null;
let list = NONE;

const read = () => {
  const stored = localStorage.getItem(WAITING_MARKS_KEY);
  if (stored !== raw) {
    raw = stored;
    try {
      list = stored ? (JSON.parse(stored) as WaitingMark[]) : NONE;
    } catch {
      list = NONE;
    }
  }
  return list;
};

const write = (next: WaitingMark[]) => {
  if (next.length) localStorage.setItem(WAITING_MARKS_KEY, JSON.stringify(next));
  else localStorage.removeItem(WAITING_MARKS_KEY);
  listeners.forEach((listener) => listener());
};

export const waitingMarks = {
  read,
  none: () => NONE,

  subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  },

  put(mark: WaitingMark) {
    write([...read().filter((one) => one.dayId !== mark.dayId || one.buyerId !== mark.buyerId), mark]);
  },

  remove(key: string) {
    write(read().filter((one) => one.key !== key));
  },

  // It can't be saved: kept, with the reason, until it has been read.
  refuse(key: string, refused: string) {
    write(read().map((one) => (one.key === key ? { ...one, refused } : one)));
  },
};
