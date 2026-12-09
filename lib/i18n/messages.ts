import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_LOCALE } from "@/i18n/config";
import { getRemoteDictionary } from "@/lib/api/translation";
import bn from "@/messages/bn.json";
import en from "@/messages/en.json";
import { overlay, type MessageTree } from "./translate";

const BUILT_IN_MESSAGES: Record<string, unknown> = { bn };

export const ENGLISH_MESSAGES: MessageTree = en;

/**
 * The full dictionary for one language: English, then the built-in
 * translation, then the backend's. Every English key is present, so missing
 * translations fall back to English instead of showing a key.
 */
export async function getMessages(locale: string): Promise<MessageTree> {
  "use cache";
  cacheLife("hours");
  cacheTag("i18n", `i18n-${locale}`);
  if (locale === DEFAULT_LOCALE) {
    const remote = await getRemoteDictionary(locale);
    return remote ? overlay(ENGLISH_MESSAGES, remote.messages) : ENGLISH_MESSAGES;
  }
  const builtIn = overlay(ENGLISH_MESSAGES, BUILT_IN_MESSAGES[locale]);
  const remote = await getRemoteDictionary(locale);
  return remote ? overlay(builtIn, remote.messages) : builtIn;
}
