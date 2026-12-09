"use client";

import { Archive, Copy, Eye, EyeOff, Monitor, Send, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { Badge, type BadgeTone } from "@/components/admin/badge";
import { CheckboxField, SelectField } from "@/components/admin/form-controls";
import { MediaField } from "@/components/cms/media-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/client";
import { aspectRatio, publishProblems } from "@/lib/promo/validate";
import { cn } from "@/lib/utils/cn";
import type { ContentMedia } from "@/types/cms";
import { PROMO_AUDIENCES, type PromoBannerInput, type PromoImage, type PromoPlacement, type PromoStatus } from "@/types/promo";
import { createBannerAction, duplicateBannerAction, setBannerStateAction, updateBannerAction } from "../actions";

interface BannerEditorProps {
  bannerId: string | null;
  initial: PromoBannerInput;
  status: PromoStatus;
  version: number;
  placements: PromoPlacement[];
  can: { manage: boolean; publish: boolean; media: boolean };
  stats: { impressions: number; clicks: number; ctr: number } | null;
}

const TONE: Record<PromoStatus, BadgeTone> = { draft: "neutral", scheduled: "teal", published: "success", expired: "neutral", archived: "danger" };

/** datetime-local value (local time) ⇄ ISO string. */
function toLocal(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const fromLocal = (value: string) => (value ? new Date(value).toISOString() : null);

const imageOf = (media: ContentMedia | null): PromoImage | null => (media ? { mediaId: media.id, url: media.url, width: media.width, height: media.height } : null);

/** One banner frame at a placement's aspect ratio, as the public renderer draws it. */
function Frame({ image, title, subtitle, cta, width, height, compact }: { image: PromoImage | null; title: string; subtitle: string; cta: string; width: number; height: number; compact: boolean }) {
  const { t } = useI18n();
  return (
    <div className="relative w-full overflow-hidden rounded-tile bg-surface-subtle" style={{ aspectRatio: `${width} / ${height}` }}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- live preview of a media library image
        <img src={image.url} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-caption text-ink-subtle">{t("promo.preview.noImage")}</span>
      )}
      {title || cta ? (
        <div className={cn("absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/60 via-black/10 to-transparent text-white", compact ? "gap-1 p-3" : "gap-2 p-5")}>
          {title ? <p className={cn("font-semibold leading-tight", compact ? "text-[15px]" : "text-[22px]")}>{title}</p> : null}
          {subtitle ? <p className={cn("opacity-90", compact ? "text-[11px]" : "text-small")}>{subtitle}</p> : null}
          {cta ? <span className={cn("mt-1 inline-flex w-fit items-center rounded-control bg-primary font-semibold text-white", compact ? "h-7 px-3 text-[11px]" : "h-9 px-4 text-small")}>{cta}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Outside render so the purity rule holds; evaluated when the button renders. */
function isFuture(iso: string | null): iso is string {
  return Boolean(iso) && new Date(iso ?? "").getTime() > Date.now();
}

export function BannerEditor({ bannerId, initial, status, version, placements, can, stats }: BannerEditorProps) {
  const { t, format } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const [banner, setBanner] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const editable = can.manage && status !== "archived";
  const set = <K extends keyof PromoBannerInput>(key: K, value: PromoBannerInput[K]) => setBanner((current) => ({ ...current, [key]: value }));
  const chosen = placements.filter((placement) => banner.placements.includes(placement.key));
  const frame = chosen[0] ?? placements[0];
  const live = status === "published" || status === "scheduled";

  const warnings: string[] = [];
  for (const placement of chosen) {
    const desktop = banner.desktopImage;
    if (desktop && desktop.width && (desktop.width < placement.desktopWidth * 0.75 || desktop.height < placement.desktopHeight * 0.75)) warnings.push(t("promo.warnings.small", { placement: placement.name, size: `${placement.desktopWidth}×${placement.desktopHeight}` }));
    if (placement.devices.includes("mobile") && !banner.mobileImage) warnings.push(t("promo.warnings.noMobile", { placement: placement.name }));
    if (!placement.active) warnings.push(t("promo.warnings.inactive", { placement: placement.name }));
  }

  const save = () =>
    start(async () => {
      setMessage(null);
      const outcome = bannerId ? await updateBannerAction(bannerId, banner, version) : await createBannerAction(banner);
      if (!outcome.ok) {
        setMessage(outcome.message);
        setErrors(outcome.fieldErrors ?? {});
        return;
      }
      setErrors({});
      notify({ tone: "success", message: t("promo.saved") });
      if (!bannerId && "id" in outcome.data) router.push(`/admin/promos/${outcome.data.id}`);
      else router.refresh();
    });

  /** Publishing always acts on saved content: unsaved edits are saved first. */
  const saveThen = async (work: () => ReturnType<typeof setBannerStateAction>) => {
    if (bannerId && JSON.stringify(banner) !== JSON.stringify(initial)) {
      const saved = await updateBannerAction(bannerId, banner, version);
      if (!saved.ok) return saved;
    }
    return work();
  };

  return (
    <div className="grid gap-6 wide:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid min-w-0 content-start gap-6">
        <fieldset disabled={!editable} className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <h2 className="text-[16px] font-semibold text-ink">{t("promo.sections.content")}</h2>
          <Input label={t("promo.fields.internalName")} value={banner.internalName} onChange={(event) => set("internalName", event.target.value)} error={errors.internalName} helper={t("promo.fields.internalNameHelp")} maxLength={120} />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label={t("admin.blog.language")} value={banner.locale} onChange={(event) => set("locale", event.target.value === "bn" ? "bn" : "en")} options={[{ value: "en", label: "English" }, { value: "bn", label: "বাংলা" }]} />
            <Input label={t("promo.fields.campaign")} value={banner.campaign} onChange={(event) => set("campaign", event.target.value.toLowerCase())} error={errors.campaign} helper={t("promo.fields.campaignHelp")} maxLength={60} />
          </div>
          <Input label={t("promo.fields.title")} value={banner.title} onChange={(event) => set("title", event.target.value)} error={errors.title} maxLength={120} lang={banner.locale} />
          <Input label={t("promo.fields.subtitle")} value={banner.subtitle} onChange={(event) => set("subtitle", event.target.value)} error={errors.subtitle} maxLength={200} lang={banner.locale} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t("promo.fields.ctaLabel")} value={banner.ctaLabel} onChange={(event) => set("ctaLabel", event.target.value)} error={errors.ctaLabel} maxLength={40} lang={banner.locale} />
            <Input label={t("promo.fields.ctaUrl")} value={banner.ctaUrl} onChange={(event) => set("ctaUrl", event.target.value)} error={errors.ctaUrl} helper={t("promo.fields.ctaUrlHelp")} placeholder="/stays/coxs-bazar" />
          </div>
        </fieldset>

        <fieldset disabled={!editable} className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <h2 className="text-[16px] font-semibold text-ink">{t("promo.sections.images")}</h2>
          {can.media ? null : <p className="rounded-sm bg-warning-tint px-3 py-2 text-caption text-ink">{t("promo.noMediaPermission")}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <MediaField label={t("promo.fields.desktopImage")} helper={errors.desktopImage ?? (frame ? t("promo.fields.recommended", { size: `${frame.desktopWidth}×${frame.desktopHeight}`, ratio: aspectRatio(frame.desktopWidth, frame.desktopHeight) }) : undefined)} url={banner.desktopImage?.url ?? ""} disabled={!editable || !can.media} onChange={(media) => set("desktopImage", imageOf(media))} />
            <MediaField label={t("promo.fields.mobileImage")} helper={frame ? t("promo.fields.recommendedMobile", { size: `${frame.mobileWidth}×${frame.mobileHeight}`, ratio: aspectRatio(frame.mobileWidth, frame.mobileHeight) }) : undefined} url={banner.mobileImage?.url ?? ""} disabled={!editable || !can.media} onChange={(media) => set("mobileImage", imageOf(media))} />
          </div>
          <Input label={t("promo.fields.alt")} value={banner.alt} onChange={(event) => set("alt", event.target.value)} error={errors.alt} helper={t("promo.fields.altHelp")} maxLength={200} lang={banner.locale} />
        </fieldset>

        <section className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-ink"><Eye className="size-4 text-ink-subtle" aria-hidden="true" />{t("promo.sections.preview")}</h2>
          {frame ? (
            <div className="grid items-start gap-4 desktop:grid-cols-[minmax(0,1fr)_200px]">
              <div className="grid gap-1.5">
                <span className="flex items-center gap-1.5 text-caption text-ink-subtle"><Monitor className="size-3.5" aria-hidden="true" />{t("promo.preview.desktop", { placement: frame.name })}</span>
                <Frame image={banner.desktopImage} title={banner.title} subtitle={banner.subtitle} cta={banner.ctaLabel} width={frame.desktopWidth} height={frame.desktopHeight} compact={frame.desktopHeight / frame.desktopWidth < 0.2} />
              </div>
              <div className="grid gap-1.5">
                <span className="flex items-center gap-1.5 text-caption text-ink-subtle"><Smartphone className="size-3.5" aria-hidden="true" />{t("promo.preview.mobile")}</span>
                <div className="rounded-[22px] border-4 border-ink/80 p-1.5"><Frame image={banner.mobileImage ?? banner.desktopImage} title={banner.title} subtitle={banner.subtitle} cta={banner.ctaLabel} width={frame.mobileWidth} height={frame.mobileHeight} compact /></div>
              </div>
            </div>
          ) : null}
          {warnings.length ? <ul className="grid gap-1">{warnings.map((warning) => <li key={warning} className="text-caption text-warning">{warning}</li>)}</ul> : null}
        </section>
      </div>

      <aside className="grid content-start gap-6">
        <section className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-ink">{t("admin.blog.publishing")}</h2>
            <Badge tone={TONE[status]}>{t(`admin.status.${status}`)}</Badge>
          </div>
          {live ? <p className="mt-2 text-caption text-ink-subtle">{t("promo.liveNotice")}</p> : null}
          <div className="mt-4 grid gap-2">
            {editable ? <Button variant={live ? "primary" : "secondary"} loading={pending} onClick={save}>{bannerId ? (live ? t("promo.actions.saveLive") : t("admin.blog.saveDraft")) : t("promo.actions.create")}</Button> : null}
            {bannerId && can.publish && !live && status !== "archived" ? (
              <ActionButton action={(reason) => saveThen(() => setBannerStateAction(bannerId, "published", reason))} label={t("promo.actions.publish")} icon={<Send className="size-4" aria-hidden="true" />} variant="primary" confirmTitle={t("promo.confirm.publishTitle")} confirmBody={isFuture(banner.startsAt) ? t("promo.confirm.publishScheduled", { when: new Date(banner.startsAt ?? "").toLocaleString() }) : t("promo.confirm.publishBody")} reason="optional" successMessage={t("promo.published")} disabled={Boolean(publishProblems(banner))} />
            ) : null}
            {bannerId && can.publish && publishProblems(banner) && !live ? <p className="text-caption text-ink-subtle">{t(publishProblems(banner) === "image" ? "promo.errors.imageRequired" : "promo.errors.placementRequired")}</p> : null}
            {bannerId && can.publish && (live || status === "expired") ? <ActionButton action={(reason) => setBannerStateAction(bannerId, "draft", reason)} label={t("promo.actions.unpublish")} icon={<EyeOff className="size-4" aria-hidden="true" />} variant="ghost" confirmTitle={t("promo.confirm.unpublishTitle")} reason="optional" successMessage={t("promo.unpublished")} /> : null}
          </div>
          {message ? <p role="alert" className="mt-3 text-small text-danger">{message}</p> : null}
          {bannerId ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
              {can.manage ? <ActionButton action={() => duplicateBannerAction(bannerId)} label={t("promo.actions.duplicate")} icon={<Copy className="size-4" aria-hidden="true" />} variant="ghost" confirmTitle={t("promo.confirm.duplicateTitle")} reason="none" successMessage={t("promo.duplicated")} /> : null}
              {can.publish && status !== "archived" ? <ActionButton action={(reason) => setBannerStateAction(bannerId, "archived", reason)} label={t("promo.actions.archive")} icon={<Archive className="size-4" aria-hidden="true" />} variant="danger" confirmTitle={t("promo.confirm.archiveTitle")} confirmBody={t("promo.confirm.archiveBody")} reason="required" successMessage={t("promo.archived")} /> : null}
              {can.publish && status === "archived" ? <ActionButton action={(reason) => setBannerStateAction(bannerId, "draft", reason)} label={t("cms.lifecycle.unarchive")} confirmTitle={t("cms.lifecycle.unarchive")} reason="optional" successMessage={t("promo.saved")} /> : null}
            </div>
          ) : null}
        </section>

        <fieldset disabled={!editable} className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <h2 className="text-[16px] font-semibold text-ink">{t("promo.sections.placement")}</h2>
          <div className="grid gap-2">
            {placements.map((placement) => (
              <CheckboxField key={placement.key} label={placement.name} description={`${placement.location} · ${placement.desktopWidth}×${placement.desktopHeight}${placement.active ? "" : ` · ${t("promo.inactive")}`}`} checked={banner.placements.includes(placement.key)} onChange={(checked) => set("placements", checked ? [...banner.placements, placement.key] : banner.placements.filter((key) => key !== placement.key))} />
            ))}
          </div>
          {errors.placements ? <p className="text-caption text-danger">{errors.placements}</p> : null}
          <div className="grid gap-4 sm:grid-cols-2 wide:grid-cols-1">
            <Input type="datetime-local" label={t("promo.fields.startsAt")} value={toLocal(banner.startsAt)} onChange={(event) => set("startsAt", fromLocal(event.target.value))} error={errors.startsAt} helper={t("promo.fields.startsAtHelp")} />
            <Input type="datetime-local" label={t("promo.fields.endsAt")} value={toLocal(banner.endsAt)} onChange={(event) => set("endsAt", fromLocal(event.target.value))} error={errors.endsAt} helper={t("promo.fields.endsAtHelp")} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input type="number" min={0} max={100} label={t("promo.fields.priority")} value={String(banner.priority)} onChange={(event) => set("priority", Number(event.target.value))} error={errors.priority} helper={t("promo.fields.priorityHelp")} />
            <Input type="number" min={0} max={9999} label={t("promo.fields.displayOrder")} value={String(banner.displayOrder)} onChange={(event) => set("displayOrder", Number(event.target.value))} error={errors.displayOrder} />
          </div>
          <SelectField label={t("promo.fields.audience")} value={banner.audience} onChange={(event) => set("audience", PROMO_AUDIENCES.find((item) => item === event.target.value) ?? "everyone")} options={PROMO_AUDIENCES.map((value) => ({ value, label: t(`promo.audience.${value}`) }))} helper={t("promo.fields.audienceHelp")} />
          <Input label={t("promo.fields.location")} value={banner.location} onChange={(event) => set("location", event.target.value.toLowerCase())} error={errors.location} helper={t("promo.fields.locationHelp")} placeholder="coxs-bazar" />
        </fieldset>

        {stats ? (
          <section className="grid grid-cols-3 gap-2 rounded-card border border-border/80 bg-surface p-5 shadow-card">
            <h2 className="col-span-3 text-[16px] font-semibold text-ink">{t("promo.stats.last30")}</h2>
            {[
              [t("promo.stats.impressions"), format.number(stats.impressions)],
              [t("promo.stats.clicks"), format.number(stats.clicks)],
              [t("promo.stats.ctr"), `${(stats.ctr * 100).toFixed(2)}%`],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-caption text-ink-subtle">{label}</p>
                <p className="text-[18px] font-semibold tabular-nums text-ink">{value}</p>
              </div>
            ))}
          </section>
        ) : null}
      </aside>
    </div>
  );
}
