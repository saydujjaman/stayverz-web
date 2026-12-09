"use client";

/*
 * File: features/help/components/help-center.tsx — the help button, the help panel and the guided tours.
 *
 * Why: every console page has help in Bangla and English, written by the super admin (SRS: page help and
 * get-started tours). This one component sits in the top bar and:
 *   - shows a "Help" button (tour mark admin.nav.help);
 *   - opens a side panel with the current page's published help (features/help/actions.ts → loadPageHelp),
 *     in the reader's language, with a note when it falls back to the other language;
 *   - lists the tours for this page and starts one on request ("Show me around");
 *   - starts the get-started tour by itself when the API says so (autoStart: first visit or a new version);
 *   - runs a tour: highlights each step's data-tour mark, shows the step text next to it (centred when the
 *     mark is not on screen, e.g. a collapsed menu), and saves progress (started / completed / dismissed).
 *
 * The API decides what to show and when; this file only renders it. Keyboard: Escape closes the tour,
 * arrow keys move between steps.
 */
import { CircleHelp, PlayCircle, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SideSheet } from "@/components/admin/side-sheet";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import { loadPageHelp, loadTours, saveTourProgress } from "../actions";
import { helpKeyFor } from "../page-keys";
import type { PageHelpView, TourView } from "../types";
import { SafeHtml } from "./safe-html";

/** Where the running tour is. */
interface Running {
  tour: TourView;
  step: number;
  restart: boolean;
}

export function HelpCenter() {
  const t = useT();
  const pathname = usePathname();
  const pageKey = helpKeyFor(pathname);
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState<PageHelpView | null>(null);
  const [helpLoading, setHelpLoading] = useState(false);
  const [tours, setTours] = useState<TourView[]>([]);
  const [running, setRunning] = useState<Running | null>(null);
  const autoStarted = useRef(false);

  // tours for this page; the get-started tour starts by itself once per page load when the API says so
  useEffect(() => {
    let cancelled = false;
    void loadTours(pageKey).then((items) => {
      if (cancelled) return;
      setTours(items);
      const first = items.find((tour) => tour.autoStart && tour.steps.length > 0);
      if (first && !autoStarted.current) {
        autoStarted.current = true;
        setRunning({ tour: first, step: 0, restart: false });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pageKey]);

  const openHelp = useCallback(() => {
    setOpen(true);
    if (!pageKey) {
      setHelp(null);
      return;
    }
    setHelpLoading(true);
    void loadPageHelp(pageKey).then((view) => {
      setHelp(view);
      setHelpLoading(false);
    });
  }, [pageKey]);

  const startTour = (tour: TourView) => {
    setOpen(false);
    setRunning({ tour, step: 0, restart: true });
  };

  return (
    <>
      <button
        type="button"
        data-tour="admin.nav.help"
        onClick={openHelp}
        className="flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
        aria-label={t("help.open")}
      >
        <CircleHelp className="size-[18px]" aria-hidden="true" />
        <span className="hidden sm:inline">{t("help.button")}</span>
      </button>

      <SideSheet
        open={open}
        onClose={() => setOpen(false)}
        title={help?.help?.title || help?.pageName || t("help.title")}
        closeLabel={t("help.close")}
        footer={
          tours.length > 0 ? (
            <div className="grid w-full gap-2">
              {tours.map((tour) => (
                <Button key={tour.id} variant="secondary" size="sm" onClick={() => startTour(tour)} leadingIcon={<PlayCircle className="size-4" aria-hidden="true" />}>
                  {tour.kind === "get_started" ? t("help.startGetStarted") : t("help.startTour", { name: tour.name })}
                </Button>
              ))}
            </div>
          ) : null
        }
      >
        {helpLoading ? (
          <p className="text-small text-ink-subtle">{t("help.loading")}</p>
        ) : help?.help && help.enabled ? (
          <div className="grid gap-3">
            {help.help.fallback ? <p className="rounded-control bg-surface-subtle px-3 py-2 text-caption text-ink-subtle">{t("help.otherLanguage")}</p> : null}
            <SafeHtml html={help.help.html} />
          </div>
        ) : (
          <p className="text-small text-ink-subtle">{t("help.none")}</p>
        )}
      </SideSheet>

      {running ? <TourRunner running={running} onChange={setRunning} /> : null}
    </>
  );
}

// ---------------------------------------------------------------- tour runner

/** Screen box of a visible element, or null (missing, hidden, or inside a closed menu). */
function boxOf(target: string): DOMRect | null {
  if (!target) return null;
  const element = document.querySelector(`[data-tour="${CSS.escape(target)}"]`);
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? rect : null;
}

const CARD_WIDTH = 320;
const GAP = 12;

/** Where the step card goes next to the highlighted box (kept on screen). */
function cardPosition(rect: DOMRect | null, placement: string): { top: number; left: number } | null {
  if (!rect || placement === "center") return null;
  const width = window.innerWidth;
  const height = window.innerHeight;
  let top = rect.bottom + GAP;
  let left = rect.left;
  if (placement === "right") {
    top = rect.top;
    left = rect.right + GAP;
  } else if (placement === "left") {
    top = rect.top;
    left = rect.left - CARD_WIDTH - GAP;
  } else if (placement === "top") {
    top = rect.top - GAP - 200;
  }
  return { top: Math.max(GAP, Math.min(top, height - 220)), left: Math.max(GAP, Math.min(left, width - CARD_WIDTH - GAP)) };
}

function TourRunner({ running, onChange }: { running: Running; onChange: (next: Running | null) => void }) {
  const t = useT();
  const { tour, step, restart } = running;
  const current = tour.steps[step];
  const [rect, setRect] = useState<DOMRect | null>(null);
  const last = step === tour.steps.length - 1;

  // find the step's mark, bring it into view and follow it while the page scrolls or resizes
  useLayoutEffect(() => {
    if (!current) return;
    const element = current.target ? document.querySelector(`[data-tour="${CSS.escape(current.target)}"]`) : null;
    element?.scrollIntoView({ block: "nearest", inline: "nearest" });
    const update = () => setRect(boxOf(current.target));
    const frame = requestAnimationFrame(update); // measure after the scroll above has happened
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [current]);

  // progress: a step seen (the first one also carries restart when started from the help panel)
  useEffect(() => {
    void saveTourProgress(tour.id, "started", step, tour.version, restart && step === 0);
  }, [tour.id, tour.version, step, restart]);

  const finish = useCallback(
    (status: "completed" | "dismissed") => {
      void saveTourProgress(tour.id, status, step, tour.version);
      onChange(null);
    },
    [tour.id, tour.version, step, onChange],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish("dismissed");
      if (event.key === "ArrowRight" && !last) onChange({ ...running, step: step + 1 });
      if (event.key === "ArrowLeft" && step > 0) onChange({ ...running, step: step - 1 });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish, last, onChange, running, step]);

  if (!current) return null;
  const position = cardPosition(rect, current.placement);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="tour-step-title">
      {/* dim the page; the highlighted mark gets a cut-out ring */}
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-tile ring-2 ring-primary transition-all duration-200"
          style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12, boxShadow: "0 0 0 9999px rgb(15 23 42 / 0.45)" }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-overlay" />
      )}

      <div
        className={position ? "fixed w-[320px] max-w-[calc(100vw-24px)]" : "fixed left-1/2 top-1/2 w-[360px] max-w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-1/2"}
        style={position ?? undefined}
      >
        <div className="rounded-card border border-border bg-surface p-5 shadow-modal">
          <div className="flex items-start justify-between gap-3">
            <p className="text-caption font-medium text-ink-subtle">{t("help.stepOf", { step: step + 1, total: tour.steps.length })}</p>
            <button type="button" onClick={() => finish("dismissed")} aria-label={t("help.closeTour")} className="-m-1 flex size-7 items-center justify-center rounded-full text-ink-secondary hover:bg-surface-subtle">
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <h2 id="tour-step-title" className="mt-1 text-body font-semibold text-ink">{current.title}</h2>
          {current.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current.image} alt="" className="mt-3 max-h-40 w-full rounded-tile object-cover" />
          ) : null}
          <SafeHtml html={current.html} className="mt-2 grid gap-2 text-small leading-6 text-ink-secondary" />
          <div className="mt-4 flex items-center justify-between gap-2">
            <button type="button" onClick={() => finish("dismissed")} className="text-small font-medium text-ink-subtle underline">{t("help.skip")}</button>
            <div className="flex gap-2">
              {step > 0 ? <Button variant="secondary" size="sm" onClick={() => onChange({ ...running, step: step - 1 })}>{t("help.back")}</Button> : null}
              <Button size="sm" onClick={() => (last ? finish("completed") : onChange({ ...running, step: step + 1 }))}>{last ? t("help.done") : t("help.next")}</Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
