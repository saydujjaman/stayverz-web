"use client";

import { createContext, useContext } from "react";
import type { ContentMedia } from "@/types/cms";

/** Lets node views open the shell's media dialog. */
export interface EditorMedia {
  pick(options?: { multiple?: boolean }): Promise<ContentMedia[]>;
}

export const EditorMediaContext = createContext<EditorMedia>({ pick: async () => [] });

export function useEditorMedia(): EditorMedia {
  return useContext(EditorMediaContext);
}
