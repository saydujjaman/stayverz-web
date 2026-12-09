"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLanguageAction } from "@/features/i18n/actions";
import { useI18n } from "@/lib/i18n/client";

/**
 * The active language, the enabled ones and a setter. Changing it saves the
 * cookie and re-renders the current page on the server, so the URL and the
 * client state of the page stay as they are.
 */
export function useLanguage() {
  const { language, languages } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const setLanguage = (code: string) => {
    if (code === language.code) return;
    startTransition(async () => {
      if (await setLanguageAction(code)) router.refresh();
    });
  };

  return { language, languages, setLanguage, pending };
}
