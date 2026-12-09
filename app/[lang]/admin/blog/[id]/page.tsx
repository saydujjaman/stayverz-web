import { Languages } from "lucide-react";
import type { Metadata } from "next";
import { NoAccess, NotFoundPanel, PageHeader } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { hasPermission } from "@/config/admin-permissions";
import { BlogEditor } from "@/features/admin/components/blog-editor";
import { blogLinkTargets } from "@/features/admin/components/blog-targets";
import { adminApi } from "@/lib/api/admin";
import { cmsApi } from "@/lib/api/cms";
import { staffWith } from "@/lib/auth/admin";
import { omit } from "@/lib/admin/format";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.blog.editArticle") };
}

async function EditArticlePage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("blog.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const [{ t }, post, taxonomy, targets, revisions] = await Promise.all([getI18n(), adminApi().blog.get(id), adminApi().blog.taxonomy(), blogLinkTargets(), cmsApi().articles.revisions(id)]);
  if (!post) return <NotFoundPanel />;
  const { status, publishAt, version, hasUnpublishedChanges } = post;
  const input = omit(post, ["id", "status", "publishAt", "publishedAt", "createdAt", "updatedAt", "version", "hasUnpublishedChanges", "updatedBy", "publishedBy"]);
  const has = (permission: Parameters<typeof hasPermission>[1]) => hasPermission(staff.permissions, permission);
  const translation = targets.find((target) => target.id !== id && target.id.startsWith("post") && target.locale !== post.locale && target.path.endsWith(`/${post.slug}`));
  return (
    <>
      <PageHeader
        back={{ href: "/admin/blog", label: t("admin.nav.blog") }}
        title={t("admin.blog.editArticle")}
        description={post.title}
        actions={translation ? null : <ButtonLink href={`/admin/blog/new?translationOf=${id}`} variant="secondary" size="sm" leadingIcon={<Languages className="size-4" aria-hidden="true" />}>{t(post.locale === "en" ? "admin.blog.addBangla" : "admin.blog.addEnglish")}</ButtonLink>}
      />
      <BlogEditor key={`${post.updatedAt}-${version}`} postId={id} initial={input} status={status} publishAt={publishAt} version={version} hasUnpublishedChanges={hasUnpublishedChanges} taxonomy={taxonomy} linkTargets={targets} siteUrl={siteConfig.url} revisions={revisions} can={{ edit: has("blog.manage"), publish: has("blog.publish"), unpublish: has("blog.unpublish"), archive: has("blog.delete"), restore: has("blog.restore") }} />
    </>
  );
}

export default adminPage(EditArticlePage);
