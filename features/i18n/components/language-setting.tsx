"use client";

import { Languages } from "lucide-react";
import { useId } from "react";
import { ListCard, ListRow } from "@/components/host/list";
import { useLanguage } from "@/hooks/use-language";
import { useT } from "@/lib/i18n/client";

/** Account setting for the interface language, built from the existing list row. */
export function LanguageSetting({ className }: { className?: string }) {
  const t = useT();
  const id = useId();
  const { language, languages, setLanguage, pending } = useLanguage();
  if (languages.length < 2) return null;
  return (
    <ListCard className={className}>
      <ListRow
        icon={Languages}
        title={<label htmlFor={id}>{t("account.language")}</label>}
        subtitle={t("account.languageSubtitle")}
        trailing={
          <select
            id={id}
            value={language.code}
            disabled={pending}
            onChange={(event) => setLanguage(event.target.value)}
            className="max-w-[9rem] cursor-pointer bg-transparent text-right text-body font-semibold text-primary outline-none hover:text-primary-strong disabled:opacity-60"
          >
            {languages.map((option) => (
              <option key={option.code} value={option.code} lang={option.code}>
                {option.nativeName}
              </option>
            ))}
          </select>
        }
      />
    </ListCard>
  );
}
