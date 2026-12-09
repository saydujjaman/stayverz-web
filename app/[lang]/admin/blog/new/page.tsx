import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { siteConfig } from "@/config/site";
import { hasPermission } from "@/config/admin-permissions";
import { BlogEditor } from "@/features/admin/components/blog-editor";
import { blogLinkTargets } from "@/features/admin/components/blog-targets";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.blog.newArticle") };
}

async function NewArticlePage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("blog.create");
  if (!allowed) return <NoAccess />;
  const { locale, translationOf } = await searchParams;
  const [{ t }, taxonomy, targets, settings] = await Promise.all([getI18n(), adminApi().blog.taxonomy(), blogLinkTargets(), adminApi().settings.get()]);
  const source = typeof translationOf === "string" ? await adminApi().blog.get(translationOf) : null;
  return (
    <>
      <PageHeader back={{ href: "/admin/blog", label: t("admin.nav.blog") }} title={t("admin.blog.newArticle")} description={source ? t("admin.blog.translating", { title: source.title }) : undefined} />
      <BlogEditor
        postId={null}
        status="draft"
        publishAt={null}
        taxonomy={taxonomy}
        linkTargets={targets}
        siteUrl={siteConfig.url}
        version={0}
        hasUnpublishedChanges={false}
        revisions={[]}
        can={{ edit: true, publish: hasPermission(staff.permissions, "blog.publish"), unpublish: false, archive: false, restore: false }}
        initial={{
          locale: locale === "bn" || (source && source.locale === "en") ? "bn" : "en",
          translationKey: source?.translationKey ?? `article-${randomUUID().slice(0, 8)}`,
          title: "",
          slug: source?.slug ?? "",
          excerpt: "",
          content: "",
          document: null,
          featured: false,
          featuredImage: source?.featuredImage ?? null,
          categoryId: source?.categoryId ?? taxonomy.categories[0]?.id ?? "",
          tags: [],
          authorId: source?.authorId ?? taxonomy.authors[0]?.id ?? "",
          relatedIds: [],
          seo: { metaTitle: "", metaDescription: "", focusKeyword: "", keywords: [], canonicalUrl: "", ogTitle: "", ogDescription: "", ogImage: "", robotsIndex: settings.blog.defaultRobotsIndex, robotsFollow: true, schemaType: "BlogPosting", breadcrumbs: true },
        }}
      />
    </>
  );
}

export default adminPage(NewArticlePage);
