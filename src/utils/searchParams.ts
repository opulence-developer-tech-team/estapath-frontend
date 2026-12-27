export type SearchParams = Record<string, string | string[] | undefined>;

// A page's address values, the first of each when one is given twice.
export const firstOf = (params: SearchParams) => (key: string) => {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
};
