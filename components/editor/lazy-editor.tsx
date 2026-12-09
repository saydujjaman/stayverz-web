"use client";

import dynamic from "next/dynamic";
import { EditorSkeleton } from "./editor-skeleton";

/**
 * The editor bundle (Tiptap, ProseMirror) loads only on editing screens and
 * only in the browser; everything else keeps its normal bundle size.
 */
export const LazyRichEditor = dynamic(() => import("./rich-editor").then((module) => module.RichEditor), {
  ssr: false,
  loading: () => <EditorSkeleton />,
});
