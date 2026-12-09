import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const mergeClasses = extendTailwindMerge({
  extend: {
    theme: {
      text: ["hero", "display", "h2", "h3", "body", "small", "caption", "label", "button", "button-sm", "price"],
      radius: ["sm", "control", "tile", "card", "sheet"],
      shadow: ["popover", "modal"],
      spacing: ["header", "sidebar", "bottom-nav"],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return mergeClasses(clsx(inputs));
}
