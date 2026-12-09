"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SelectField, TextareaField } from "@/components/admin/form-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { slugify } from "@/lib/admin/format";
import { emptyDocument } from "@/lib/content/schema";
import { useT } from "@/lib/i18n/client";
import type { ContentLocale } from "@/types/cms";
import { createPageAction } from "../actions";

/** Creates a custom page as a draft, then opens the full editor. */
export function NewPageForm() {
  const t = useT();
  const router = useRouter();
  const [locale, setLocale] = useState<ContentLocale>("en");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setMessage(null);
      const outcome = await createPageAction({ slug, translations: { [locale]: { title, summary, document: emptyDocument(), seo: { metaTitle: "", metaDescription: "", ogImage: "", robotsIndex: true } } } });
      if (outcome.ok) router.push(`/admin/content/${outcome.data.id}`);
      else {
        setMessage(outcome.message);
        setErrors(outcome.fieldErrors ?? {});
      }
    });

  return (
    <form
      className="grid max-w-2xl gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <SelectField label={t("admin.blog.language")} value={locale} onChange={(event) => setLocale(event.target.value === "bn" ? "bn" : "en")} options={[{ value: "en", label: "English" }, { value: "bn", label: "বাংলা" }]} helper={t("cms.pages.newLanguageHelp")} />
      <Input
        label={t("cms.pages.pageTitle")}
        value={title}
        maxLength={140}
        required
        error={errors[`${locale}.title`]}
        onChange={(event) => {
          setTitle(event.target.value);
          if (!touched) setSlug(slugify(event.target.value));
        }}
      />
      <Input label={t("admin.blog.slug")} value={slug} required error={errors.slug} helper={`/pages/${slug}`} onChange={(event) => { setTouched(true); setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-")); }} />
      <TextareaField label={t("cms.pages.summary")} value={summary} onChange={(event) => setSummary(event.target.value)} rows={2} maxLength={300} helper={t("cms.pages.summaryHelp")} />
      {message ? <p role="alert" className="text-small text-danger">{message}</p> : null}
      <div><Button type="submit" loading={pending}>{t("cms.pages.createDraft")}</Button></div>
    </form>
  );
}
