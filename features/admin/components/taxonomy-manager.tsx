"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { slugify } from "@/lib/admin/format";
import { useT } from "@/lib/i18n/client";
import type { BlogAuthor, BlogCategory } from "@/types/admin";
import { saveAuthorAction, saveCategoryAction } from "../actions";

function CategoryRow({ category }: { category: BlogCategory }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [value, setValue] = useState(category);
  const { run, pending, error, fieldErrors } = useAction(saveCategoryAction);
  return (
    <form
      className="grid gap-3 border-b border-border px-5 py-4 last:border-b-0 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
      onSubmit={async (event) => {
        event.preventDefault();
        const outcome = await run(value);
        if (outcome.ok) {
          notify({ tone: "success", message: t("admin.actions.saved") });
          if (!category.id) setValue({ id: "", slug: "", name: { en: "", bn: "" } });
          router.refresh();
        }
      }}
    >
      <Input label={t("admin.blog.nameEnglish")} value={value.name.en} onChange={(event) => setValue((current) => ({ ...current, name: { ...current.name, en: event.target.value }, slug: category.id ? current.slug : slugify(event.target.value) }))} error={fieldErrors["name.en"]} />
      <Input label={t("admin.blog.nameBangla")} value={value.name.bn} onChange={(event) => setValue((current) => ({ ...current, name: { ...current.name, bn: event.target.value } }))} error={fieldErrors["name.bn"]} />
      <Input label={t("admin.blog.slug")} value={value.slug} onChange={(event) => setValue((current) => ({ ...current, slug: event.target.value }))} error={fieldErrors.slug} />
      <Button type="submit" variant={category.id ? "secondary" : "primary"} loading={pending}>{category.id ? t("admin.actions.save") : t("admin.actions.add")}</Button>
      {error && !Object.keys(fieldErrors).length ? <p className="text-small text-danger sm:col-span-4">{error}</p> : null}
    </form>
  );
}

function AuthorRow({ author }: { author: BlogAuthor }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [value, setValue] = useState(author);
  const { run, pending, fieldErrors } = useAction(saveAuthorAction);
  return (
    <form
      className="grid gap-3 border-b border-border px-5 py-4 last:border-b-0 sm:grid-cols-[1fr_2fr_auto] sm:items-end"
      onSubmit={async (event) => {
        event.preventDefault();
        const outcome = await run(value);
        if (outcome.ok) {
          notify({ tone: "success", message: t("admin.actions.saved") });
          if (!author.id) setValue({ id: "", name: "", bio: "" });
          router.refresh();
        }
      }}
    >
      <Input label={t("admin.users.name")} value={value.name} onChange={(event) => setValue((current) => ({ ...current, name: event.target.value }))} error={fieldErrors.name} />
      <Input label={t("admin.blog.bio")} value={value.bio} onChange={(event) => setValue((current) => ({ ...current, bio: event.target.value }))} error={fieldErrors.bio} />
      <Button type="submit" variant={author.id ? "secondary" : "primary"} loading={pending}>{author.id ? t("admin.actions.save") : t("admin.actions.add")}</Button>
    </form>
  );
}

export function TaxonomyManager({ categories, authors }: { categories: BlogCategory[]; authors: BlogAuthor[] }) {
  const t = useT();
  return (
    <div className="grid gap-6 wide:grid-cols-2">
      <section className="rounded-card border border-border/80 bg-surface shadow-card">
        <h2 className="border-b border-border px-5 py-4 text-[16px] font-semibold">{t("admin.blog.categories")}</h2>
        {categories.map((category) => <CategoryRow key={category.id} category={category} />)}
        <CategoryRow category={{ id: "", slug: "", name: { en: "", bn: "" } }} />
      </section>
      <section className="self-start rounded-card border border-border/80 bg-surface shadow-card">
        <h2 className="border-b border-border px-5 py-4 text-[16px] font-semibold">{t("admin.blog.authors")}</h2>
        {authors.map((author) => <AuthorRow key={author.id} author={author} />)}
        <AuthorRow author={{ id: "", name: "", bio: "" }} />
      </section>
    </div>
  );
}
