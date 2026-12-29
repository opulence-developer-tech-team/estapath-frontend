import { clsx, type ClassValue } from "clsx";

// Joins classes; it doesn't settle clashes (18 Part A3). Two classes that set
// the same thing never meet here: a shared component's changeable defaults
// are in globals.css's components layer, which a caller's classes always
// beat. tests/unit/classNames.test.ts checks every use.
export const cn = (...inputs: ClassValue[]) => clsx(inputs);
