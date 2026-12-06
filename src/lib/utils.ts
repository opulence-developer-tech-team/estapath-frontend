import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// tailwind-merge must know the design system's text sizes (globals.css
// --text-c*): otherwise it takes text-c14 for a colour and drops the colour
// next to it, e.g. a danger button's red.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "c12", "c14", "c16", "c18", "c20", "c24", "c30",
        "display-s", "headline-m", "headline-s", "title-l", "title-m", "title-s",
        "body-l", "body-m", "body-s", "label-l", "label-m", "label-s",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
