// "1 message", "2,000 messages".
export const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

// An example in a field (the rule is in resources/placeholders.ts).
export const eg = (example: string) => `e.g. ${example}`;
