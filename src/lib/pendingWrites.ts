// Writes a screen has already shown as done (Part B: optimistic) whose
// answer hasn't come back yet, grouped by what they change. Another screen
// that reads the same thing waits for them first, so moving on straight away
// never shows what was there before (11 December walkthrough: a question
// accepted on the AI tab missing from the draft opened right after).
const pending = new Map<string, Set<Promise<unknown>>>();

export const propertyInfoWrites = (estateId: string) => `property-info:${estateId}`;

export const trackWrite = <T>(key: string, write: Promise<T>): Promise<T> => {
  const set = pending.get(key) ?? new Set<Promise<unknown>>();
  pending.set(key, set);
  set.add(write);
  const done = () => {
    set.delete(write);
    if (!set.size) pending.delete(key);
  };
  write.then(done, done);
  return write;
};

export const writesSettled = async (key: string) => {
  await Promise.allSettled([...(pending.get(key) ?? [])]);
};
