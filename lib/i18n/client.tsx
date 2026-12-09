"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { LanguageInfo } from "@/i18n/config";
import { createFormatter, type Formatter } from "./format";
import { createTranslator, type MessageTree, type Translate } from "./translate";

interface I18nValue {
  language: LanguageInfo;
  languages: LanguageInfo[];
  t: Translate;
  format: Formatter;
}

const I18nContext = createContext<I18nValue | null>(null);

/**
 * Gives Client Components the active language. It receives only that
 * language's dictionary (already merged with the English fallback).
 */
export function I18nProvider({
  language,
  languages,
  messages,
  children,
}: {
  language: LanguageInfo;
  languages: LanguageInfo[];
  messages: MessageTree;
  children: ReactNode;
}) {
  const value = useMemo<I18nValue>(
    () => ({ language, languages, t: createTranslator(messages, messages), format: createFormatter(language) }),
    [language, languages, messages],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}

export function useT(): Translate {
  return useI18n().t;
}
