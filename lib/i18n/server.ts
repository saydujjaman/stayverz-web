import "server-only";

import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { lang } from "next/root-params";
import { cache } from "react";
import { LOCALE_COOKIE, type LanguageInfo } from "@/i18n/config";
import { getLanguage, getLanguageSettings } from "@/lib/i18n/registry";
import { isSeoLocale, type SeoLocale } from "@/lib/seo/locales";
import { createFormatter, type Formatter } from "./format";
import { ENGLISH_MESSAGES, getMessages } from "./messages";
import { createTranslator, type MessageTree, type Translate } from "./translate";

export interface I18n {
  language: LanguageInfo;
  messages: MessageTree;
  t: Translate;
  format: Formatter;
}

async function build(language: LanguageInfo): Promise<I18n> {
  const messages = await getMessages(language.code);
  return { language, messages, t: createTranslator(messages, ENGLISH_MESSAGES), format: createFormatter(language) };
}

/** Server Components: the language of the current route (the `[lang]` root segment set by proxy.ts). */
export const getI18n = cache(async (): Promise<I18n> => build(await getLanguage(await lang())));

/** Public SEO pages: the route language, which must be English or Bangla; any other gets a 404. */
export async function getPublicI18n(): Promise<I18n & { locale: SeoLocale }> {
  const i18n = await getI18n();
  const locale = i18n.language.code;
  if (!isSeoLocale(locale)) notFound();
  return { ...i18n, locale };
}

/** Server Actions and Route Handlers, which have no route language: the saved preference. */
export async function getRequestI18n(): Promise<I18n> {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  const { defaultLanguage } = await getLanguageSettings();
  return build(await getLanguage(saved ?? defaultLanguage));
}
