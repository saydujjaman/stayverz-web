"use client";

import { ImageIcon, Info, Mic, Sparkles, Star, TriangleAlert, Upload } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { DescriptionMode, OnboardingAssistant } from "@/types/onboarding";
import { useAI } from "@/hooks/use-ai";
import { addPhotosAction, suggestTitlesAction, transcribeAction } from "../../actions";
import { useOnboarding } from "../onboarding-context";
import { StepFrame } from "../step-frame";
import { FieldError, StatusPill } from "../ui";

type Field = "title" | "description";

const softButton = "inline-flex h-10 items-center gap-2 rounded-control border border-border bg-surface px-4 text-[14px] font-semibold text-ink hover:bg-surface-subtle";
const aiButton = "inline-flex h-10 items-center gap-2 rounded-control bg-teal-tint px-4 text-[14px] font-semibold text-teal hover:bg-teal-tint/70";

function Listening({ onStop }: { onStop: () => void }) {
  const { t } = useI18n();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="mt-4 flex items-center gap-4 rounded-tile bg-teal-tint px-4 py-3" role="status">
      <span className="flex h-6 items-center gap-[3px]" aria-hidden="true">
        {[10, 18, 12, 22, 14, 20, 9, 16, 12, 19, 8, 14].map((height, index) => (
          <span key={index} className="w-[2px] rounded-full bg-teal motion-safe:animate-pulse" style={{ height, animationDelay: `${index * 90}ms` }} />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-ink">{t("photosStep.listening", { time: `0:${String(seconds).padStart(2, "0")}` })}</span>
        <span className="block text-small text-ink-subtle">{t("photosStep.speakLanguages")}</span>
      </span>
      <button type="button" onClick={onStop} className="h-10 shrink-0 rounded-control bg-teal px-5 text-[14px] font-semibold text-accent-foreground">
        {t("photosStep.stop")}
      </button>
    </div>
  );
}

/** S3 Photos and title, with the Speak and Write with AI states (S3.1 to S3.4). */
export function PhotosStep({ assistant }: { assistant: OnboardingAssistant }) {
  const { draft, values, update, setDraft, errors } = useOnboarding();
  const { notify } = useToast();
  const { t, format } = useI18n();
  const [busy, startTransition] = useTransition();
  const ai = useAI();
  const pending = busy || ai.streaming;
  const [listening, setListening] = useState<Field | null>(null);
  const [titles, setTitles] = useState<{ page: number; items: string[] } | null>(null);
  const [aiDraft, setAiDraft] = useState<{ mode: DescriptionMode; attempt: number; text: string } | null>(null);
  const takeRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const { rooms, titleMax, descriptionMax, titleHint, tip } = draft.photos;
  const total = rooms.reduce((sum, room) => sum + room.photos.length, 0);
  const covered = rooms.every((room) => room.photos.length > 0);

  const upload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const form = new FormData();
    for (const file of Array.from(files).slice(0, 20)) form.append("photos", file);
    startTransition(async () => {
      const result = await addPhotosAction(draft.id, form);
      if (!result.ok) return notify({ tone: "error", message: result.message });
      setDraft((current) => ({ ...current, photos: { ...current.photos, rooms: result.data } }));
      notify({ tone: "success", message: files.length === 1 ? t("photosStep.photoAdded") : t("photosStep.photosAdded", { count: format.number(files.length) }) });
    });
  };

  const loadTitles = (page: number) =>
    startTransition(async () => {
      const result = await suggestTitlesAction(draft.id, page);
      if (!result.ok) return notify({ tone: "error", message: result.message });
      setTitles({ page, items: result.data });
    });

  /** Streams the Assistant's description into the draft card as it is written. */
  const loadDescription = (mode: DescriptionMode, attempt: number) => {
    setAiDraft({ mode, attempt, text: "" });
    void ai.stream({ task: "listing_description", draftId: draft.id, mode, attempt }, (text) => setAiDraft({ mode, attempt, text })).then((outcome) => {
      if (outcome.ok) return;
      setAiDraft(null);
      if (!outcome.cancelled) notify({ tone: "error", message: outcome.message });
    });
  };

  const stopListening = (field: Field) =>
    startTransition(async () => {
      setListening(null);
      const result = await transcribeAction(draft.id, field);
      if (!result.ok) return notify({ tone: "error", message: result.message });
      update(field === "title" ? { title: result.data.slice(0, titleMax) } : { description: result.data.slice(0, descriptionMax) });
    });

  const cardClass = (active: boolean, error: boolean) =>
    cn("rounded-card border bg-surface p-4 desktop:p-5", error ? "border-danger" : active ? "border-teal" : "border-border");

  return (
    <StepFrame step="photos" title={t("photosStep.title")} subtitle={t("photosStep.subtitle")} assistant={assistant}>
      <div className="flex flex-col gap-4 rounded-tile border border-dashed border-primary/60 bg-primary-tint p-4 desktop:flex-row desktop:items-center desktop:px-5">
        <span className="hidden size-11 shrink-0 items-center justify-center rounded-full bg-surface text-primary desktop:flex" aria-hidden="true">
          <Upload className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-semibold text-ink">{t("photosStep.addMore")}</p>
          <p className="text-small text-ink-secondary">{t("photosStep.addMoreHint")}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 desktop:flex">
          <button type="button" disabled={pending} onClick={() => takeRef.current?.click()} className={cn(softButton, "h-11 justify-center text-[15px]")}>
            {t("photosStep.take")}
          </button>
          <button type="button" disabled={pending} onClick={() => galleryRef.current?.click()} className={cn(softButton, "h-11 justify-center text-[15px]")}>
            {t("photosStep.gallery")}
          </button>
        </div>
        <input ref={takeRef} type="file" accept="image/jpeg,image/png" capture="environment" className="sr-only" tabIndex={-1} onChange={(event) => { upload(event.target.files); event.target.value = ""; }} />
        <input ref={galleryRef} type="file" accept="image/jpeg,image/png" multiple className="sr-only" tabIndex={-1} onChange={(event) => { upload(event.target.files); event.target.value = ""; }} />
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <h2 className="text-h3 text-ink">{t("photosStep.summary", { photos: format.number(total), rooms: format.number(rooms.length) })}</h2>
        {covered ? <StatusPill tone="success">{t("photosStep.allCovered")}</StatusPill> : null}
      </div>
      <FieldError message={errors.photos} />
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 wide:grid-cols-3">
        {rooms.map((room) => (
          <li key={room.id} className="rounded-tile border border-border p-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-body font-semibold text-ink">{room.name}</p>
              <p className="text-small text-ink-subtle">{t("photosStep.count", { count: format.number(room.photos.length) })}</p>
            </div>
            <ul className="mt-2.5 grid grid-cols-2 gap-2">
              {room.photos.slice(0, 2).map((item) => (
                <li key={item.id} className="relative flex h-[72px] flex-col items-center justify-center gap-1 rounded-sm bg-border/80 text-caption font-normal text-ink-secondary">
                  {item.cover ? (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-caption font-semibold text-ink">
                      <Star className="size-3 text-primary" aria-hidden="true" />
                      {t("photosStep.cover")}
                    </span>
                  ) : item.warning ? (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-warning-tint px-2 py-0.5 text-caption font-semibold text-warning">
                      <TriangleAlert className="size-3" aria-hidden="true" />
                      {item.warning}
                    </span>
                  ) : (
                    <>
                      <ImageIcon className="size-4" aria-hidden="true" />
                      {room.name}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-6 wide:grid-cols-[minmax(0,0.55fr)_minmax(0,0.8fr)]">
        <div className={cardClass(listening === "title" || titles !== null, Boolean(errors.title))}>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="listing-title" className="text-body font-medium text-ink">
              {t("photosStep.titleLabel")}
            </label>
            <span className="text-small text-ink-subtle">{t("photosStep.length", { used: format.number(values.title.length), max: format.number(titleMax) })}</span>
          </div>
          <input
            id="listing-title"
            value={values.title}
            maxLength={titleMax}
            onChange={(event) => update({ title: event.target.value })}
            className="mt-2 w-full bg-transparent text-[16px] font-semibold text-ink outline-none"
          />
          {titles ? null : listening === "title" ? null : <p className="mt-2 text-small text-ink-subtle">{titleHint}</p>}
          <FieldError message={errors.title} />
          {listening === "title" ? (
            <Listening onStop={() => stopListening("title")} />
          ) : titles ? (
            <div className="mt-4 rounded-tile bg-teal-tint p-4">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-teal">
                <Sparkles className="size-4" aria-hidden="true" />
                {t("photosStep.pickTitle")}
              </p>
              <ul className="mt-3 space-y-2">
                {titles.items.map((item) => (
                  <li key={item} className="flex items-center gap-3 rounded-sm bg-surface px-4 py-2.5">
                    <span className="min-w-0 flex-1 text-[14px] text-ink">{item}</span>
                    <button
                      type="button"
                      onClick={() => {
                        update({ title: item.slice(0, titleMax) });
                        setTitles(null);
                      }}
                      className="shrink-0 text-[14px] font-semibold text-teal"
                    >
                      {t("photosStep.use")}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={pending} onClick={() => loadTitles(titles.page + 1)} className={softButton}>
                  {t("photosStep.showMore")}
                </button>
                <button type="button" onClick={() => setTitles(null)} className={softButton}>
                  {t("photosStep.close")}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => setListening("title")} className={softButton}>
                <Mic className="size-4" aria-hidden="true" />
                {t("photosStep.speak")}
              </button>
              <button type="button" disabled={pending} onClick={() => loadTitles(0)} className={aiButton}>
                <Sparkles className="size-4" aria-hidden="true" />
                {t("photosStep.writeWithAi")}
              </button>
            </div>
          )}
        </div>

        <div className={cardClass(listening === "description" || aiDraft !== null, Boolean(errors.description))}>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="listing-description" className="text-body font-medium text-ink">
              {t("photosStep.description")}
            </label>
            <span className="text-small text-ink-subtle">{t("photosStep.length", { used: format.number(values.description.length), max: format.number(descriptionMax) })}</span>
          </div>
          <textarea
            id="listing-description"
            value={values.description}
            maxLength={descriptionMax}
            rows={4}
            onChange={(event) => update({ description: event.target.value })}
            className="mt-2 w-full resize-y bg-transparent text-body text-ink-secondary outline-none"
          />
          <FieldError message={errors.description} />
          {listening === "description" ? (
            <Listening onStop={() => stopListening("description")} />
          ) : aiDraft ? (
            <div className="mt-3 rounded-tile bg-teal-tint p-4">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-teal">
                <Sparkles className="size-4" aria-hidden="true" />
                {t("photosStep.aiDraft")}
              </p>
              <p className="mt-2 text-[14px] leading-[22px] text-ink-secondary">{aiDraft.text}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    update({ description: aiDraft.text.slice(0, descriptionMax) });
                    setAiDraft(null);
                  }}
                  className="h-10 rounded-control bg-teal px-4 text-[14px] font-semibold text-accent-foreground"
                >
                  {t("photosStep.useThis")}
                </button>
                <button type="button" disabled={pending} onClick={() => loadDescription(aiDraft.mode, aiDraft.attempt + 1)} className={softButton}>
                  {t("photosStep.tryAgain")}
                </button>
                <button type="button" onClick={() => setAiDraft(null)} className={softButton}>
                  {t("photosStep.close")}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => setListening("description")} className={softButton}>
                <Mic className="size-4" aria-hidden="true" />
                {t("photosStep.speak")}
              </button>
              <button type="button" disabled={pending} onClick={() => loadDescription("write", 0)} className={aiButton}>
                <Sparkles className="size-4" aria-hidden="true" />
                {t("photosStep.writeWithAi")}
              </button>
              <button type="button" disabled={pending} onClick={() => loadDescription("shorter", 0)} className={softButton}>
                {t("photosStep.shorter")}
              </button>
              <button type="button" disabled={pending} onClick={() => loadDescription("warmer", 0)} className={softButton}>
                {t("photosStep.warmer")}
              </button>
            </div>
          )}
        </div>
      </div>
      <p className="mt-6 flex items-start gap-2 rounded-control bg-teal-tint px-4 py-2.5 text-[14px] leading-5 text-teal-strong">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {tip}
      </p>
    </StepFrame>
  );
}
