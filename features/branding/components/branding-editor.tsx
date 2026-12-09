"use client";

import { Check, Eye, History, RotateCcw, Save, Send, TriangleAlert, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/admin/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { dayOf } from "@/lib/admin/format";
import { useI18n } from "@/lib/i18n/client";
import { BRAND_DEFAULT_IDENTITY, brandChanges, brandContrast, resolveBranding } from "@/lib/branding/rules";
import { BRAND_ASSET_SLOTS, type BrandAsset, type BrandAssetSlot, type BrandConfig, type BrandIdentity, type BrandingState, type BrandRevision, type BrandRevisionSummary, type PublicBranding } from "@/types/branding";
import { brandRevisionAction, discardBrandDraftAction, publishBrandingAction, rollbackBrandingAction, saveBrandDraftAction } from "../actions";
import { AssetCard } from "./asset-card";
import { BrandPreviews } from "./brand-previews";

export interface BrandingPermissions {
  edit: boolean;
  upload: boolean;
  publish: boolean;
  rollback: boolean;
}

const COLORS = ["primaryColor", "secondaryColor", "accentColor"] as const;
const HEX = /^#[0-9a-f]{6}$/i;

function assetIds(assets: BrandConfig["assets"]): Record<BrandAssetSlot, string | null> {
  return Object.fromEntries(BRAND_ASSET_SLOTS.map((slot) => [slot, assets[slot]?.id ?? null])) as Record<BrandAssetSlot, string | null>;
}

/** The console editor: draft identity and files, live previews, publish, history and rollback. */
export function BrandingEditor({ state, revisions, can }: { state: BrandingState; revisions: BrandRevisionSummary[]; can: BrandingPermissions }) {
  const { t, format } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const [identity, setIdentity] = useState<BrandIdentity>(state.draft.identity);
  const [assets, setAssets] = useState<BrandConfig["assets"]>(state.draft.assets);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [viewing, setViewing] = useState<BrandRevision | null>(null);

  const draft: BrandConfig = useMemo(() => ({ identity, assets }), [identity, assets]);
  const dirty = brandChanges(state.draft, draft).length > 0;
  const unpublished = brandChanges(state.published, draft);
  const contrast = brandContrast(identity);
  const contrastOk = contrast.every((check) => check.ok);
  const validColors = COLORS.every((key) => HEX.test(identity[key]));
  const preview: PublicBranding = resolveBranding(validColors ? draft : { ...draft, identity: { ...identity, ...Object.fromEntries(COLORS.filter((key) => !HEX.test(identity[key])).map((key) => [key, BRAND_DEFAULT_IDENTITY[key]])) } }, state.publishedRevision, state.updatedAt);

  const save = async () => {
    setMessage("");
    const outcome = await saveBrandDraftAction({ identity, assets: assetIds(assets) }, state.version);
    if (!outcome.ok) {
      setErrors(outcome.fieldErrors ?? {});
      setMessage(outcome.message);
      return null;
    }
    setErrors({});
    return outcome.data;
  };

  const saveDraft = () =>
    startTransition(async () => {
      const saved = await save();
      if (!saved) return;
      notify({ tone: "success", message: t("branding.saved") });
      router.refresh();
    });

  const saveThenPublish = async (reason: string) => {
    let version = state.version;
    if (dirty) {
      const saved = await save();
      if (!saved) return { ok: false as const, message: message || t("admin.validation.fixFields") };
      version = saved.version;
    }
    return publishBrandingAction(version, reason);
  };

  const setColor = (key: (typeof COLORS)[number], value: string) => setIdentity((current) => ({ ...current, [key]: value.trim().toLowerCase() }));
  const restoreDefaults = () => {
    setIdentity({ ...BRAND_DEFAULT_IDENTITY });
    setAssets(Object.fromEntries(BRAND_ASSET_SLOTS.map((slot) => [slot, null])) as BrandConfig["assets"]);
  };
  const fieldLabel = (field: string) => {
    const [group, key] = field.split(".");
    const slot = BRAND_ASSET_SLOTS.find((item) => item === key);
    if (group === "assets" && slot) return t(`branding.slots.${slot}`);
    const name = (["displayName", "shortName", ...COLORS] as const).find((item) => item === key);
    return name ? t(`branding.fields.${name}`) : field;
  };
  const view = (id: string) =>
    startTransition(async () => {
      const outcome = await brandRevisionAction(id);
      if (outcome.ok) setViewing(outcome.data);
      else notify({ tone: "error", message: outcome.message });
    });

  return (
    <div className="grid gap-6 wide:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid min-w-0 content-start gap-6">
        <fieldset disabled={!can.edit} className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">{t("branding.sections.identity")}</h2>
            <p className="text-small text-ink-subtle">{t("branding.identityHelp")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t("branding.fields.displayName")} value={identity.displayName} maxLength={40} onChange={(event) => setIdentity((current) => ({ ...current, displayName: event.target.value }))} error={errors.displayName} helper={t("branding.fields.displayNameHelp")} />
            <Input label={t("branding.fields.shortName")} value={identity.shortName} maxLength={12} onChange={(event) => setIdentity((current) => ({ ...current, shortName: event.target.value }))} error={errors.shortName} helper={t("branding.fields.shortNameHelp")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {COLORS.map((key) => (
              <div key={key}>
                <label className="mb-1.5 block text-small font-semibold text-ink" htmlFor={`brand-${key}`}>{t(`branding.fields.${key}`)}</label>
                <div className="flex items-center gap-2">
                  <input type="color" aria-label={t(`branding.fields.${key}`)} value={HEX.test(identity[key]) ? identity[key] : BRAND_DEFAULT_IDENTITY[key]} onChange={(event) => setColor(key, event.target.value)} className="h-11 w-12 shrink-0 cursor-pointer rounded-sm border border-border bg-surface" />
                  <input id={`brand-${key}`} value={identity[key]} onChange={(event) => setColor(key, event.target.value)} maxLength={7} spellCheck={false} className="h-11 w-full min-w-0 rounded-control border border-border px-3 font-mono text-small text-ink" />
                </div>
                {errors[key] ? <p className="mt-1 text-caption text-danger">{errors[key]}</p> : identity[key] !== BRAND_DEFAULT_IDENTITY[key] ? <button type="button" className="mt-1 text-caption text-ink-subtle underline" onClick={() => setColor(key, BRAND_DEFAULT_IDENTITY[key])}>{t("branding.resetColor", { color: BRAND_DEFAULT_IDENTITY[key] })}</button> : <p className="mt-1 text-caption text-ink-subtle">{t("branding.defaultColor")}</p>}
              </div>
            ))}
          </div>
          <ul className="grid gap-1.5 rounded-tile bg-surface-subtle p-3 text-small" aria-label={t("branding.contrast.title")}>
            {contrast.map((check) => (
              <li key={check.check} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-ink-secondary">
                  {check.ok ? <Check className="size-4 text-success" aria-hidden="true" /> : <TriangleAlert className="size-4 text-danger" aria-hidden="true" />}
                  {t(`branding.contrast.${check.check}`)}
                </span>
                <span className={check.ok ? "tabular-nums text-ink-subtle" : "tabular-nums font-semibold text-danger"}>{t("branding.contrast.ratio", { ratio: check.ratio.toFixed(2), minimum: check.minimum })}</span>
              </li>
            ))}
          </ul>
          {!contrastOk ? <p role="alert" className="text-small text-danger">{t("branding.errors.contrast")}</p> : null}
        </fieldset>

        <section className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card" aria-labelledby="brand-files">
          <div>
            <h2 id="brand-files" className="text-[16px] font-semibold text-ink">{t("branding.sections.files")}</h2>
            <p className="text-small text-ink-subtle">{can.upload ? t("branding.filesHelp") : t("branding.noUpload")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 wide:grid-cols-3">
            {BRAND_ASSET_SLOTS.map((slot) => (
              <AssetCard key={slot} slot={slot} asset={assets[slot]} original={state.draft.assets[slot]} canUpload={can.upload} canEdit={can.edit} onChange={(asset: BrandAsset | null) => setAssets((current) => ({ ...current, [slot]: asset }))} />
            ))}
          </div>
        </section>

        <section className="grid gap-4 rounded-card border border-border/80 bg-surface p-5 shadow-card" aria-labelledby="brand-preview">
          <div>
            <h2 id="brand-preview" className="text-[16px] font-semibold text-ink">{t("branding.sections.preview")}</h2>
            <p className="text-small text-ink-subtle">{t("branding.previewHelp")}</p>
          </div>
          <BrandPreviews brand={preview} />
        </section>
      </div>

      <aside className="grid content-start gap-6 wide:sticky wide:top-20 wide:self-start">
        <section className="grid gap-3 rounded-card border border-border/80 bg-surface p-5 shadow-card" aria-labelledby="brand-publishing">
          <div className="flex items-center justify-between gap-2">
            <h2 id="brand-publishing" className="text-[16px] font-semibold text-ink">{t("branding.sections.publishing")}</h2>
            <Badge tone={unpublished.length ? "warning" : "success"}>{unpublished.length ? t("branding.status.draft") : t("branding.status.live")}</Badge>
          </div>
          <p className="text-small text-ink-subtle">
            {state.publishedRevision ? t("branding.liveRevision", { number: state.publishedRevision, when: state.publishedAt ? format.date(dayOf(state.publishedAt), "dayMonthYear") : "" }) : t("branding.neverPublished")}
          </p>
          {unpublished.length ? (
            <div className="rounded-tile bg-warning-tint p-3 text-small text-warning">
              <p className="font-medium">{t("branding.pending", { count: unpublished.length })}</p>
              <ul className="mt-1 list-inside list-disc text-caption">{unpublished.map((field) => <li key={field}>{fieldLabel(field)}</li>)}</ul>
            </div>
          ) : null}
          {dirty ? <p className="text-caption text-ink-subtle">{t("branding.unsaved")}</p> : null}
          <div className="grid gap-2">
            {can.edit ? <Button variant="secondary" loading={pending} disabled={!dirty} leadingIcon={<Save className="size-4" aria-hidden="true" />} onClick={saveDraft}>{t("branding.saveDraft")}</Button> : null}
            {can.publish ? (
              <ActionButton action={saveThenPublish} label={t("branding.publish")} icon={<Send className="size-4" aria-hidden="true" />} variant="primary" size="md" confirmTitle={t("branding.confirm.publishTitle")} confirmBody={t("branding.confirm.publishBody")} reason="required" successMessage={t("branding.published")} disabled={!unpublished.length || !contrastOk || !validColors || !identity.displayName.trim()} />
            ) : null}
            {can.edit && state.unpublishedChanges.length ? <ActionButton action={(reason) => discardBrandDraftAction(reason)} label={t("branding.discard")} icon={<Undo2 className="size-4" aria-hidden="true" />} variant="ghost" confirmTitle={t("branding.confirm.discardTitle")} confirmBody={t("branding.confirm.discardBody")} reason="optional" successMessage={t("branding.discarded")} /> : null}
            {can.edit ? <Button variant="ghost" leadingIcon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={restoreDefaults}>{t("branding.restoreDefaults")}</Button> : null}
          </div>
          {message ? <p role="alert" className="text-small text-danger">{message}</p> : null}
          <p className="text-caption text-ink-subtle">{t("branding.publishNote")}</p>
        </section>

        <section className="grid gap-3 rounded-card border border-border/80 bg-surface p-5 shadow-card" aria-labelledby="brand-history">
          <h2 id="brand-history" className="flex items-center gap-2 text-[16px] font-semibold text-ink"><History className="size-4" aria-hidden="true" />{t("branding.sections.history")}</h2>
          {revisions.length ? (
            <ol className="grid gap-3">
              {revisions.map((revision) => (
                <li key={revision.id} className="grid gap-1.5 rounded-tile border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-small font-semibold text-ink">{t(revision.kind === "rollback" ? "branding.revision.rollback" : "branding.revision.published", { number: revision.number, from: revision.restoredFrom ?? 0 })}</span>
                    {revision.current ? <Badge tone="success">{t("branding.revision.current")}</Badge> : null}
                  </div>
                  <p className="text-caption text-ink-subtle">{format.date(dayOf(revision.publishedAt), "dayMonthYear")}{revision.publishedBy ? ` · ${revision.publishedBy.name}` : ""}</p>
                  {revision.note ? <p className="text-caption text-ink-secondary">“{revision.note}”</p> : null}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="ghost" leadingIcon={<Eye className="size-4" aria-hidden="true" />} onClick={() => view(revision.id)}>{t("branding.revision.view")}</Button>
                    {can.rollback && !revision.current ? <ActionButton action={(reason) => rollbackBrandingAction(revision.id, reason)} label={t("branding.revision.restore")} icon={<RotateCcw className="size-4" aria-hidden="true" />} variant="ghost" confirmTitle={t("branding.confirm.rollbackTitle", { number: revision.number })} confirmBody={t("branding.confirm.rollbackBody")} reason="required" successMessage={t("branding.rolledBack")} /> : null}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-small text-ink-subtle">{t("branding.revision.none")}</p>
          )}
        </section>
      </aside>

      <Dialog open={viewing !== null} onClose={() => setViewing(null)} title={viewing ? t("branding.revision.previewTitle", { number: viewing.number }) : ""} className="desktop:w-[min(880px,calc(100vw-48px))]">
        {viewing ? <BrandPreviews brand={resolveBranding(viewing.config, viewing.number, viewing.publishedAt)} /> : null}
      </Dialog>
    </div>
  );
}
