import { ComponentType } from "react";
import { LaterPart } from "@/types/shared";

/** A part of a page brought by `bring`, and kept once it is here. A try that failed can be made again. */
export const laterPart = <P extends object>(bring: () => Promise<{ default: ComponentType<P> }>): LaterPart<P> => {
  let ready: ComponentType<P> | null = null;
  return { ready: () => ready, load: async () => (ready ??= (await bring()).default) };
};
