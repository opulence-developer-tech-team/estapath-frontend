import { SelectOption } from "@/types/shared";

/** A dropdown's options with the saved one always among them: until the list comes, and when it is no longer on it. */
export const withSaved = (options: SelectOption[], saved?: SelectOption) => (!saved || options.some(({ value }) => value === saved.value) ? options : [saved, ...options]);
