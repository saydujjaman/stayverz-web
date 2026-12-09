"use client";

import { ImageUp, RotateCcw, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";
import { BRAND_ASSET_RULES } from "@/lib/branding/rules";
import type { BrandAsset, BrandAssetSlot } from "@/types/branding";

/* eslint-disable @next/next/no-img-element -- brand file previews on three backgrounds */

const CHECKER = "repeating-conic-gradient(#e6e8ea 0% 25%, #ffffff 0% 50%) 50% / 16px 16px";

function isAsset(value: unknown): value is BrandAsset {
  return typeof value === "object" && value !== null && "id" in value && "slot" in value && "url" in value;
}

/** Quick browser-side check so obvious mistakes fail before uploading; the server decides. */
async function preCheck(file: File, slot: BrandAssetSlot): Promise<"badType" | "tooLarge" | "badSize" | null> {
  const rule = BRAND_ASSET_RULES[slot];
  const type = file.type === "image/svg+xml" || /\.svg$/i.test(file.name) ? "image/svg+xml" : file.type;
  if (!rule.mimeTypes.some((allowed) => allowed === type)) return "badType";
  if (file.size > rule.maxBytes) return "tooLarge";
  if (type === "image/svg+xml") return null;
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    bitmap.close();
    if (width < rule.minWidth || height < rule.minHeight) return "badSize";
    if (rule.square && Math.abs(width - height) > Math.max(1, width * 0.01)) return "badSize";
  } catch {
    return "badType";
  }
  return null;
}

export function AssetCard({ slot, asset, original, canUpload, canEdit, onChange }: { slot: BrandAssetSlot; asset: BrandAsset | null; original: BrandAsset | null; canUpload: boolean; canEdit: boolean; onChange: (asset: BrandAsset | null) => void }) {
  const { t, format } = useI18n();
  const rule = BRAND_ASSET_RULES[slot];
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const src = asset?.url ?? rule.fallback;
  const changed = (asset?.id ?? null) !== (original?.id ?? null);
  const accept = rule.mimeTypes.map((type) => (type === "image/svg+xml" ? ".svg,image/svg+xml" : type)).join(",");

  const upload = async (file: File) => {
    setError("");
    const problem = await preCheck(file, slot);
    if (problem) {
      setError(t(`branding.upload.${problem}`));
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.set("slot", slot);
      form.set("file", file);
      const response = await fetch("/cms/branding", { method: "POST", body: form });
      const body: unknown = await response.json().catch(() => null);
      const data = typeof body === "object" && body !== null && "data" in body ? body.data : null;
      const message = typeof body === "object" && body !== null && "message" in body && typeof body.message === "string" ? body.message : "";
      if (response.ok && isAsset(data)) onChange(data);
      else setError(message || t("branding.upload.failed"));
    } catch {
      setError(t("branding.upload.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="grid content-start gap-3 rounded-tile border border-border p-4" aria-labelledby={`${id}-title`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id={`${id}-title`} className="text-small font-semibold text-ink">{t(`branding.slots.${slot}`)}</h3>
          <p className="text-caption text-ink-subtle">{t(`branding.slotHelp.${slot}`)}</p>
        </div>
        {changed ? <span className="shrink-0 rounded-[5px] bg-warning-tint px-1.5 py-0.5 text-caption font-medium text-warning">{t("branding.draftChange")}</span> : null}
      </div>
      <div className="grid grid-cols-3 overflow-hidden rounded-sm border border-border" aria-label={t("branding.backgrounds")}>
        {([{ key: "light", style: { background: "#ffffff" } }, { key: "dark", style: { background: "#171717" } }, { key: "checker", style: { background: CHECKER } }] as const).map((surface) => (
          <div key={surface.key} className="grid h-20 place-items-center p-2" style={surface.style} title={t(`branding.surface.${surface.key}`)}>
            <img src={src} alt={surface.key === "light" ? t(`branding.slots.${slot}`) : ""} className="max-h-full max-w-full object-contain" />
          </div>
        ))}
      </div>
      <p className="text-caption text-ink-subtle">
        {asset ? `${asset.filename} · ${asset.mimeType.replace("image/", "").replace("+xml", "").toUpperCase()} · ${asset.width}×${asset.height} · ${format.number(Math.round(asset.sizeBytes / 1024))} KB` : t("branding.usingDefault")}
      </p>
      <p className="text-caption text-ink-subtle">{t("branding.rule", { types: rule.mimeTypes.map((type) => type.replace("image/", "").replace("+xml", "").toUpperCase()).join(", "), size: rule.recommended, max: `${Math.round(rule.maxBytes / 1024)} KB` })}</p>
      {error ? <p role="alert" className="text-caption text-danger">{error}</p> : null}
      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          {canUpload ? (
            <>
              <input ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload(file); }} />
              <Button size="sm" variant="secondary" loading={busy} leadingIcon={<ImageUp className="size-4" aria-hidden="true" />} onClick={() => input.current?.click()}>{asset ? t("branding.replace") : t("branding.upload.button")}</Button>
            </>
          ) : null}
          {asset ? <Button size="sm" variant="ghost" leadingIcon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => onChange(null)}>{t("branding.useDefault")}</Button> : null}
          {changed ? <Button size="sm" variant="ghost" leadingIcon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => onChange(original)}>{t("branding.undo")}</Button> : null}
        </div>
      ) : null}
    </article>
  );
}
