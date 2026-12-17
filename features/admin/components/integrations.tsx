"use client";

/*
 * File: features/admin/components/integrations.tsx — the API integration forms and buttons (web Sprint 19, Figma A2–A10).
 *
 * Why: super admins connect and look after the companies Stayverz talks to. The pages
 * (app/[lang]/admin/integrations/…) are server components; everything that opens, types or clicks lives here:
 *   AddIntegrationButton   "Add integration" → the catalogue panel (A2): pick a company, or "Add custom API"
 *   ConnectButton          "Connect" / "Set up" / "Edit settings" → the 3-step connect dialog (A3 Keys, A4 Test,
 *                          A5 Use and go live)
 *   CustomApiButton        "Add custom API" (A6): base URL, sign-in method, keys, a test request that must answer 2xx
 *   TestNowButton          runs the checks and shows each result (A4 / "Test now" on A7)
 *   PauseButton            pause / resume new calls (A7)
 *   RotateKeysButton       new keys, tested first; the old ones keep working 24 hours (A9)
 *   DisconnectButton       type the name to remove the keys and the integration (A7)
 *   CallRow                a log row that opens the call's details in a side panel (A8)
 *   CopyButton             copies the callback address
 * Secrets are typed into password boxes with an eye button; saved secrets are never shown again (only their last 4
 * characters); leaving a secret box empty keeps the saved one.
 * Server actions: features/admin/integration-actions.ts.
 */
import { Check, Copy, Eye, EyeOff, Info, Pause, Play, Plug, Plus, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SideSheet } from "@/components/admin/side-sheet";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import {
  addCustomIntegrationAction,
  catalogueAction,
  disconnectIntegrationAction,
  integrationAction,
  integrationLogAction,
  integrationSettingsAction,
  pauseIntegrationAction,
  rotateKeysAction,
  saveKeysAction,
  testIntegrationAction,
} from "@/features/admin/integration-actions";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { CatalogueItem, CheckResult, IntegrationCall, IntegrationDetail, IntegrationEnv, MaskedKey, TestResult } from "@/services/stayverz/integrations";

const CATEGORY_FILTERS = ["all", "payments", "sms_email", "ai", "maps", "identity", "sign_in"] as const;

// ───────────────────────────── small parts ─────────────────────────────

/** A labelled text box; `secret` hides the text behind an eye button. */
function KeyInput({ label, value, onChange, secret, placeholder, helper, error }: { label: string; value: string; onChange: (v: string) => void; secret?: boolean; placeholder?: string; helper?: string; error?: string }) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  return (
    <label className="grid gap-1 text-small font-semibold text-ink">
      {label}
      <span className="relative">
        <input
          type={secret && !shown ? "password" : "text"}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
          className={cn(controlClasses(!!error), "font-mono font-normal", secret && "pr-10")}
        />
        {secret ? (
          <button type="button" onClick={() => setShown((s) => !s)} aria-label={t(shown ? "admin.integrations.hide" : "admin.integrations.show")} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-control text-ink-subtle hover:bg-surface-subtle">
            {shown ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
          </button>
        ) : null}
      </span>
      {error ? <span className="text-caption font-normal text-danger">{error}</span> : helper ? <span className="text-caption font-normal text-ink-subtle">{helper}</span> : null}
    </label>
  );
}

/** Copies text and says so for two seconds. */
export function CopyButton({ text }: { text: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          setDone(false);
        }
      }}
      className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-caption font-semibold text-primary-strong hover:bg-surface-subtle"
    >
      {done ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      {t(done ? "admin.integrations.copied" : "admin.integrations.copy")}
    </button>
  );
}

/** Test / Live switch. */
function EnvSwitch({ value, onChange }: { value: IntegrationEnv; onChange: (v: IntegrationEnv) => void }) {
  const { t } = useI18n();
  return (
    <span role="radiogroup" aria-label={t("admin.integrations.environment")} className="inline-flex rounded-control border border-border p-0.5">
      {(["test", "live"] as const).map((e) => (
        <button key={e} type="button" role="radio" aria-checked={value === e} onClick={() => onChange(e)} className={cn("h-8 rounded-[6px] px-3 text-small font-medium", value === e ? "bg-ink text-white" : "text-ink-secondary hover:bg-surface-subtle")}>
          {t(`admin.integrations.env.${e}`)}
        </button>
      ))}
    </span>
  );
}

const CHECK_TONE: Record<CheckResult["status"], string> = {
  passed: "bg-success-tint text-success",
  failed: "bg-danger-tint text-danger",
  skipped: "bg-surface-subtle text-ink-secondary",
  info: "bg-primary-tint/60 text-primary-strong",
};

/** The checks of one test, each with its result and, when it failed, how to fix it. */
export function CheckList({ result }: { result: TestResult }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-3">
      <p className={cn("flex items-center gap-2 rounded-control px-3.5 py-2.5 text-small font-semibold", result.ok ? "bg-success-tint text-success" : "bg-danger-tint text-danger")}>
        {result.ok ? <Check className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
        {t(result.ok ? "admin.integrations.testOk" : "admin.integrations.testFailed", { env: t(`admin.integrations.env.${result.environment}`) })}
      </p>
      <ul className="divide-y divide-border rounded-tile border border-border/80">
        {result.checks.map((c) => (
          <li key={c.name} className="flex items-start gap-3 px-3.5 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-small font-semibold text-ink">{t(`admin.integrations.check.${c.name}`)}</span>
              <span className="block break-all text-caption text-ink-subtle">{c.detail}</span>
              {c.status === "failed" && c.fix ? <span className="mt-1 block text-caption text-danger">{c.fix}</span> : null}
            </span>
            <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", CHECK_TONE[c.status])}>{t(`admin.integrations.checkStatus.${c.status}`)}</span>
            {c.name === "callback" && c.status === "info" ? <CopyButton text={c.detail} /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ───────────────────────────── catalogue (A2) ─────────────────────────────

/** "Add integration": the catalogue panel; choosing a company opens the connect dialog. */
export function AddIntegrationButton({ label }: { label: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CatalogueItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof CATEGORY_FILTERS)[number]>("all");
  const [q, setQ] = useState("");
  const [connect, setConnect] = useState<string | null>(null);
  const [custom, setCustom] = useState(false);

  const start = async () => {
    setOpen(true);
    const r = await catalogueAction();
    if (r.ok) setItems(r.data);
    else setError(r.message);
  };
  const shown = (items ?? []).filter((i) => (filter === "all" || i.category === filter) && (!q.trim() || `${i.name} ${i.vendor}`.toLowerCase().includes(q.trim().toLowerCase())));

  return (
    <>
      <Button size="sm" onClick={() => void start()} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>{label}</Button>
      <SideSheet open={open} onClose={() => setOpen(false)} title={t("admin.integrations.catalogue.title")} closeLabel={t("admin.integrations.close")}>
        <div className="grid gap-4">
          <p className="text-small text-ink-subtle">{t("admin.integrations.catalogue.help")}</p>
          <label className="relative">
            <span className="sr-only">{t("admin.integrations.catalogue.search")}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
            <input value={q} onChange={(event) => setQ(event.target.value)} placeholder={t("admin.integrations.catalogue.search")} className={cn(controlClasses(false), "pl-9")} />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_FILTERS.map((c) => (
              <button key={c} type="button" onClick={() => setFilter(c)} aria-pressed={filter === c} className={cn("rounded-full border px-3 py-1 text-caption font-semibold", filter === c ? "border-ink bg-ink text-white" : "border-border text-ink-secondary hover:bg-surface-subtle")}>
                {c === "all" ? t("admin.common.all") : t(`admin.integrations.cat.${c}`)}
              </button>
            ))}
          </div>
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
          {items === null && !error ? <p className="text-small text-ink-subtle">{t("admin.integrations.loading")}</p> : null}
          <ul className="grid gap-2 tablet:grid-cols-2">
            {shown.map((i) => (
              <li key={i.code} className="flex items-center gap-3 rounded-tile border border-border/80 px-3 py-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-control bg-surface-subtle text-caption font-bold text-ink-secondary">{i.name.slice(0, 2).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-small font-semibold text-ink">{i.name}</span>
                  <span className="block truncate text-caption text-ink-subtle">{t(`admin.integrations.cat.${i.category}`)}</span>
                </span>
                {i.connected ? (
                  <span className="rounded-full bg-success-tint px-2 py-0.5 text-[11px] font-semibold text-success">{t("admin.integrations.connected")}</span>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => { setOpen(false); setConnect(i.code); }}>{t("admin.integrations.setUp")}</Button>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-3 rounded-tile bg-surface-subtle px-4 py-3">
            <span>
              <span className="block text-small font-semibold text-ink">{t("admin.integrations.catalogue.notListed")}</span>
              <span className="block text-caption text-ink-subtle">{t("admin.integrations.catalogue.notListedHelp")}</span>
            </span>
            <Button size="sm" variant="secondary" onClick={() => { setOpen(false); setCustom(true); }}>{t("admin.integrations.custom.title")}</Button>
          </div>
        </div>
      </SideSheet>
      {connect ? <ConnectDialog code={connect} onClose={() => setConnect(null)} /> : null}
      {custom ? <CustomApiDialog onClose={() => setCustom(false)} /> : null}
    </>
  );
}

// ───────────────────────────── connect (A3–A5) ─────────────────────────────

/** "Connect", "Set up" or "Edit settings": opens the three-step connect dialog for one integration. */
export function ConnectButton({ code, label, variant = "secondary" }: { code: string; label: string; variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant={variant} onClick={() => setOpen(true)} leadingIcon={<Plug className="size-4" aria-hidden="true" />}>{label}</Button>
      {open ? <ConnectDialog code={code} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** The connect dialog: 1 Keys, 2 Test, 3 Use and go live. Loads the integration when it opens. */
function ConnectDialog({ code, onClose }: { code: string; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const [detail, setDetail] = useState<IntegrationDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [env, setEnv] = useState<IntegrationEnv>("test");
  const [values, setValues] = useState<Record<string, string>>({});
  const [test, setTest] = useState<TestResult | null>(null);
  const [uses, setUses] = useState<string[]>([]);
  const [checkout, setCheckout] = useState(false);
  const [limit, setLimit] = useState("");
  const [goEnv, setGoEnv] = useState<IntegrationEnv>("test");
  const save = useAction(saveKeysAction);
  const runTest = useAction(testIntegrationAction);
  const settings = useAction(integrationSettingsAction);

  // load the integration when the dialog opens (the answer fills the form; ignored if the dialog closed first)
  useEffect(() => {
    let alive = true;
    void integrationAction(code).then((r) => {
      if (!alive) return;
      if (!r.ok) {
        setLoadError(r.message);
        return;
      }
      setDetail(r.data);
      setEnv(r.data.environment);
      setGoEnv(r.data.environment);
      setUses(r.data.uses.length ? r.data.uses : r.data.availableUses.slice(0, 1));
      setCheckout(r.data.showAtCheckout);
      setLimit(r.data.dailyLimitPaisa ? String(Math.round(r.data.dailyLimitPaisa / 100)) : "");
    });
    return () => {
      alive = false;
    };
  }, [code]);

  const keys: MaskedKey[] = detail ? detail.keys[env] : [];
  const testAndContinue = async () => {
    const saved = await save.run(code, env, { ...values, base_url: values.base_url ?? "" });
    if (!saved.ok) return;
    setDetail(saved.data);
    setValues({});
    const r = await runTest.run(code, env);
    if (r.ok) {
      setTest(r.data);
      setStep(2);
    }
  };

  const title = detail ? t("admin.integrations.connect.title", { name: detail.name }) : t("admin.integrations.loading");
  const stepHelp = step === 1 ? "admin.integrations.connect.step1" : step === 2 ? "admin.integrations.connect.step2" : "admin.integrations.connect.step3";

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      description={detail ? t(stepHelp, { name: detail.name }) : undefined}
      className="desktop:w-[min(640px,calc(100vw-48px))]"
      footer={
        detail ? (
          step === 1 ? (
            <>
              <Button variant="secondary" onClick={onClose}>{t("admin.integrations.cancel")}</Button>
              <Button loading={save.pending || runTest.pending} onClick={() => void testAndContinue()}>{t("admin.integrations.connect.testConnection")}</Button>
            </>
          ) : step === 2 ? (
            <>
              <Button variant="secondary" onClick={() => setStep(1)}>{t("admin.integrations.back")}</Button>
              <Button disabled={!test?.ok} onClick={() => setStep(3)}>{t("admin.integrations.continue")}</Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setStep(2)}>{t("admin.integrations.back")}</Button>
              <Button
                loading={settings.pending}
                onClick={async () => {
                  const r = await settings.run(code, { uses, showAtCheckout: checkout, dailyLimitTaka: limit, environment: goEnv, activate: true });
                  if (!r.ok) return;
                  notify({ tone: "success", message: t(goEnv === "live" ? "admin.integrations.connect.liveDone" : "admin.integrations.connect.saved", { name: r.data.name }) });
                  onClose();
                  router.refresh();
                }}
              >
                {t(goEnv === "live" ? "admin.integrations.connect.goLive" : "admin.integrations.connect.useInTest")}
              </Button>
            </>
          )
        ) : null
      }
    >
      <div className="mt-5 grid gap-4">
        {loadError ? <p role="alert" className="text-small text-danger">{loadError}</p> : null}
        {detail ? (
          <ol className="flex items-center gap-2 text-caption font-semibold" aria-label={t("admin.integrations.connect.steps")}>
            {([1, 2, 3] as const).map((s) => (
              <li key={s} className={cn("flex items-center gap-1.5", step === s ? "text-ink" : "text-ink-subtle")}>
                <span className={cn("grid size-5 place-items-center rounded-full text-[11px]", step > s ? "bg-success text-white" : step === s ? "bg-ink text-white" : "bg-surface-subtle")}>{step > s ? <Check className="size-3" aria-hidden="true" /> : s}</span>
                {t(`admin.integrations.connect.stepName${s}`)}
              </li>
            ))}
          </ol>
        ) : null}

        {detail && step === 1 ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-small font-semibold text-ink">{t("admin.integrations.environment")}</span>
              <EnvSwitch value={env} onChange={(e) => { setEnv(e); setValues({}); }} />
            </div>
            {keys.map((k) => (
              <KeyInput
                key={`${env}-${k.key}`}
                label={k.label}
                secret={k.secret}
                value={values[k.key] ?? (k.secret ? "" : (k.value ?? ""))}
                onChange={(v) => setValues((c) => ({ ...c, [k.key]: v }))}
                placeholder={k.secret && k.set ? t("admin.integrations.keepSaved", { hint: k.hint ?? "••••" }) : undefined}
                helper={k.secret ? t("admin.integrations.secretHelp") : undefined}
                error={save.fieldErrors?.[`values.${k.key}`]}
              />
            ))}
            <KeyInput label={t("admin.integrations.baseUrl")} value={values.base_url ?? detail.baseUrl[env]} onChange={(v) => setValues((c) => ({ ...c, base_url: v }))} helper={t("admin.integrations.baseUrlHelp")} error={save.fieldErrors?.["values.base_url"]} />
            {detail.callbackUrl ? (
              <div className="grid gap-1">
                <span className="text-small font-semibold text-ink">{t("admin.integrations.callbackUrl")}</span>
                <span className="flex items-center justify-between gap-2 rounded-control border border-border bg-surface-subtle px-3 py-2 font-mono text-caption text-ink-secondary">
                  <span className="truncate">{detail.callbackUrl}</span>
                  <CopyButton text={detail.callbackUrl} />
                </span>
                <span className="text-caption text-ink-subtle">{t("admin.integrations.callbackHelp", { name: detail.name })}</span>
              </div>
            ) : null}
            {!detail.inUse ? (
              <p className="flex items-start gap-2 rounded-control bg-primary-tint/50 px-3.5 py-2.5 text-small text-ink-secondary">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {t("admin.integrations.notYetUsed")}
              </p>
            ) : null}
            {save.error || runTest.error ? <p role="alert" className="text-small text-danger">{save.error ?? runTest.error}</p> : null}
          </>
        ) : null}

        {detail && step === 2 && test ? (
          <>
            <CheckList result={test} />
            <Button variant="ghost" size="sm" loading={runTest.pending} onClick={async () => { const r = await runTest.run(code, env); if (r.ok) setTest(r.data); }} leadingIcon={<RefreshCw className="size-4" aria-hidden="true" />}>
              {t("admin.integrations.runAgain")}
            </Button>
          </>
        ) : null}

        {detail && step === 3 ? (
          <>
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-small font-semibold text-ink">{t("admin.integrations.connect.useFor", { name: detail.name })}</legend>
              {detail.availableUses.map((u) => (
                <label key={u} className="flex cursor-pointer items-center gap-2.5 text-small text-ink">
                  <input type="checkbox" checked={uses.includes(u)} onChange={(event) => setUses((c) => (event.target.checked ? [...c, u] : c.filter((x) => x !== u)))} className="size-4 accent-[var(--color-primary)]" />
                  {t(`admin.integrations.use.${u}` as MessageKey)}
                </label>
              ))}
            </fieldset>
            {detail.checkout ? (
              <label className="flex cursor-pointer items-start gap-2.5 text-small text-ink">
                <input type="checkbox" checked={checkout} onChange={(event) => setCheckout(event.target.checked)} className="mt-0.5 size-4 accent-[var(--color-primary)]" />
                <span>
                  <span className="block font-semibold">{t("admin.integrations.connect.showAtCheckout", { name: detail.name })}</span>
                  <span className="block text-caption text-ink-subtle">{t("admin.integrations.connect.showAtCheckoutHelp")}</span>
                </span>
              </label>
            ) : null}
            {detail.category === "payments" ? (
              <KeyInput label={t("admin.integrations.connect.dailyLimit")} value={limit} onChange={setLimit} placeholder="5,00,000" helper={t("admin.integrations.connect.dailyLimitHelp", { name: detail.name })} error={settings.fieldErrors?.dailyLimitPaisa} />
            ) : null}
            <div className="grid gap-1.5">
              <span className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-small font-semibold text-ink">{t("admin.integrations.environment")}</span>
                <EnvSwitch value={goEnv} onChange={setGoEnv} />
              </span>
              {goEnv === "live" ? (
                <span className="text-caption text-ink-subtle">
                  {t("admin.integrations.connect.liveHelp", { name: detail.name })}{" "}
                  {!detail.keys.live.every((k) => k.optional || k.set) ? (
                    <button type="button" className="font-semibold text-primary-strong hover:underline" onClick={() => { setEnv("live"); setValues({}); setStep(1); }}>
                      {t("admin.integrations.connect.addLiveKeys")}
                    </button>
                  ) : null}
                </span>
              ) : null}
            </div>
            {settings.error ? <p role="alert" className="text-small text-danger">{settings.error}</p> : null}
          </>
        ) : null}
      </div>
    </Dialog>
  );
}

// ───────────────────────────── custom API (A6) ─────────────────────────────

/** "Add custom API" from the page header. */
export function CustomApiButton({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>{label}</Button>
      {open ? <CustomApiDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const AUTH_KEYS: Record<"api_key" | "oauth2" | "basic", { key: string; secret: boolean; label: MessageKey }[]> = {
  api_key: [{ key: "api_key", secret: true, label: "admin.integrations.custom.apiKey" }],
  oauth2: [
    { key: "client_id", secret: false, label: "admin.integrations.custom.clientId" },
    { key: "client_secret", secret: true, label: "admin.integrations.custom.clientSecret" },
  ],
  basic: [
    { key: "username", secret: false, label: "admin.integrations.custom.username" },
    { key: "password", secret: true, label: "admin.integrations.custom.password" },
  ],
};

function CustomApiDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const [form, setForm] = useState({ name: "", category: "other", categoryLabel: "", baseUrl: "https://", authMethod: "api_key" as "api_key" | "oauth2" | "basic", headerName: "X-API-Key", tokenUrl: "", testMethod: "GET", testPath: "/health" });
  const [values, setValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<TestResult | null>(null);
  const add = useAction(addCustomIntegrationAction);
  const set = (k: keyof typeof form, v: string) => setForm((c) => ({ ...c, [k]: v }));

  return (
    <Dialog
      open
      onClose={onClose}
      title={t("admin.integrations.custom.title")}
      description={t("admin.integrations.custom.help")}
      className="desktop:w-[min(640px,calc(100vw-48px))]"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t("admin.integrations.cancel")}</Button>
          <Button
            loading={add.pending}
            onClick={async () => {
              const r = await add.run({ ...form, values: Object.fromEntries(AUTH_KEYS[form.authMethod].map((k) => [k.key, values[k.key] ?? ""])) });
              if (!r.ok) return;
              setResult(r.data.test);
              if (r.data.saved && r.data.code) {
                notify({ tone: "success", message: t("admin.integrations.custom.done", { name: form.name.trim() }) });
                onClose();
                router.push(`/admin/integrations/${r.data.code}`);
              }
            }}
          >
            {t("admin.integrations.custom.submit")}
          </Button>
        </>
      }
    >
      <div className="mt-5 grid gap-4">
        <div className="grid gap-4 tablet:grid-cols-2">
          <KeyInput label={t("admin.integrations.custom.name")} value={form.name} onChange={(v) => set("name", v)} placeholder="Pathao Courier" error={add.fieldErrors?.name} />
          <KeyInput label={t("admin.integrations.custom.categoryLabel")} value={form.categoryLabel} onChange={(v) => set("categoryLabel", v)} placeholder={t("admin.integrations.custom.categoryPlaceholder")} />
        </div>
        <label className="grid gap-1 text-small font-semibold text-ink">
          {t("admin.integrations.custom.category")}
          <select value={form.category} onChange={(event) => set("category", event.target.value)} className={cn(controlClasses(false), "cursor-pointer font-normal")}>
            {(["payments", "sms_email", "ai", "maps", "identity", "sign_in", "other"] as const).map((c) => <option key={c} value={c}>{t(`admin.integrations.cat.${c}`)}</option>)}
          </select>
        </label>
        <KeyInput label={t("admin.integrations.baseUrl")} value={form.baseUrl} onChange={(v) => set("baseUrl", v)} helper={t("admin.integrations.custom.baseUrlHelp")} error={add.fieldErrors?.baseUrl ?? add.fieldErrors?.["values.base_url"]} />
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-small font-semibold text-ink">{t("admin.integrations.custom.signIn")}</legend>
          <span role="radiogroup" className="inline-flex w-max rounded-control border border-border p-0.5">
            {(["api_key", "oauth2", "basic"] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={form.authMethod === m} onClick={() => { set("authMethod", m); setValues({}); }} className={cn("h-8 rounded-[6px] px-3 text-small font-medium", form.authMethod === m ? "bg-ink text-white" : "text-ink-secondary hover:bg-surface-subtle")}>
                {t(`admin.integrations.custom.method_${m}`)}
              </button>
            ))}
          </span>
        </fieldset>
        {form.authMethod === "api_key" ? <KeyInput label={t("admin.integrations.custom.headerName")} value={form.headerName} onChange={(v) => set("headerName", v)} /> : null}
        {form.authMethod === "oauth2" ? <KeyInput label={t("admin.integrations.custom.tokenUrl")} value={form.tokenUrl} onChange={(v) => set("tokenUrl", v)} error={add.fieldErrors?.tokenUrl} /> : null}
        {AUTH_KEYS[form.authMethod].map((k) => (
          <KeyInput key={k.key} label={t(k.label)} secret={k.secret} value={values[k.key] ?? ""} onChange={(v) => setValues((c) => ({ ...c, [k.key]: v }))} error={add.fieldErrors?.[`values.${k.key}`]} />
        ))}
        <div className="grid gap-1">
          <span className="text-small font-semibold text-ink">{t("admin.integrations.custom.testRequest")}</span>
          <span className="flex gap-2">
            <select value={form.testMethod} onChange={(event) => set("testMethod", event.target.value)} aria-label={t("admin.integrations.custom.testMethod")} className={cn(controlClasses(false), "w-28 cursor-pointer font-normal")}>
              {["GET", "POST", "HEAD"].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <input value={form.testPath} onChange={(event) => set("testPath", event.target.value)} aria-label={t("admin.integrations.custom.testPath")} className={cn(controlClasses(!!add.fieldErrors?.testPath), "flex-1 font-mono font-normal")} />
          </span>
          <span className="text-caption text-ink-subtle">{t("admin.integrations.custom.testHelp")}</span>
        </div>
        {result && !result.ok ? <CheckList result={result} /> : null}
        <p className="text-caption text-ink-subtle">{t("admin.integrations.custom.startsInTest")}</p>
        {add.error ? <p role="alert" className="text-small text-danger">{add.error}</p> : null}
      </div>
    </Dialog>
  );
}

// ───────────────────────────── details page actions (A7, A9) ─────────────────────────────

/** "Test now": runs the checks for the environment in use and shows them. */
export function TestNowButton({ code }: { code: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [result, setResult] = useState<TestResult | null>(null);
  const run = useAction(testIntegrationAction);
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        loading={run.pending}
        leadingIcon={<ShieldCheck className="size-4" aria-hidden="true" />}
        onClick={async () => {
          const r = await run.run(code);
          if (r.ok) {
            setResult(r.data);
            router.refresh();
          }
        }}
      >
        {t("admin.integrations.testNow")}
      </Button>
      {run.error ? <span role="alert" className="text-caption text-danger">{run.error}</span> : null}
      <Dialog open={!!result} onClose={() => setResult(null)} title={t("admin.integrations.testNow")} footer={<Button onClick={() => setResult(null)}>{t("admin.integrations.close")}</Button>}>
        <div className="mt-5">{result ? <CheckList result={result} /> : null}</div>
      </Dialog>
    </>
  );
}

/** Pause or resume new calls (keys are kept). */
export function PauseButton({ code, paused }: { code: string; paused: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const run = useAction(pauseIntegrationAction);
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={run.pending}
      leadingIcon={paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
      onClick={async () => {
        const r = await run.run(code, !paused);
        if (!r.ok) {
          notify({ tone: "error", message: r.message });
          return;
        }
        notify({ tone: "success", message: t(paused ? "admin.integrations.resumed" : "admin.integrations.paused", { name: r.data.name }) });
        router.refresh();
      }}
    >
      {t(paused ? "admin.integrations.resume" : "admin.integrations.pause")}
    </Button>
  );
}

/** A9: new keys for the environment in use; tested first; the old keys keep working 24 hours. */
export function RotateKeysButton({ code, name, keys }: { code: string; name: string; keys: MaskedKey[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const run = useAction(rotateKeysAction);
  const close = () => {
    setValues({});
    setOpen(false);
  };
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} leadingIcon={<RefreshCw className="size-4" aria-hidden="true" />}>{t("admin.integrations.rotate.button")}</Button>
      <Dialog
        open={open}
        onClose={close}
        title={t("admin.integrations.rotate.title", { name })}
        description={t("admin.integrations.rotate.help", { name })}
        footer={
          <>
            <Button variant="secondary" onClick={close}>{t("admin.integrations.cancel")}</Button>
            <Button
              loading={run.pending}
              onClick={async () => {
                const r = await run.run(code, values);
                if (!r.ok) return;
                notify({ tone: "success", message: t("admin.integrations.rotate.done", { name }) });
                close();
                router.refresh();
              }}
            >
              {t("admin.integrations.rotate.button")}
            </Button>
          </>
        }
      >
        <div className="mt-5 grid gap-4">
          {keys.map((k) => (
            <KeyInput key={k.key} label={t("admin.integrations.rotate.newKey", { label: k.label })} secret={k.secret} value={values[k.key] ?? ""} onChange={(v) => setValues((c) => ({ ...c, [k.key]: v }))} placeholder={k.secret ? (k.hint ?? undefined) : (k.value ?? undefined)} error={run.fieldErrors?.[`values.${k.key}`]} />
          ))}
          <p className="flex items-start gap-2 rounded-control bg-primary-tint/50 px-3.5 py-2.5 text-small text-ink-secondary">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t("admin.integrations.rotate.grace")}
          </p>
          {run.error ? <p role="alert" className="text-small text-danger">{run.error}</p> : null}
          {run.fieldErrors && Object.keys(run.fieldErrors).some((k) => !k.startsWith("values.")) ? (
            <ul className="grid gap-1 text-caption text-danger">
              {Object.entries(run.fieldErrors).filter(([k]) => !k.startsWith("values.")).map(([k, v]) => <li key={k}>{t(`admin.integrations.check.${k as CheckResult["name"]}`)}: {v}</li>)}
            </ul>
          ) : null}
        </div>
      </Dialog>
    </>
  );
}

/** Disconnect: type the name to remove the keys and the integration; its logs stay. */
export function DisconnectButton({ code, name, inUse }: { code: string; name: string; inUse: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const run = useAction(disconnectIntegrationAction);
  return (
    <>
      <Button size="sm" variant="danger" onClick={() => setOpen(true)}>{t("admin.integrations.disconnect.button")}</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("admin.integrations.disconnect.title", { name })}
        description={t("admin.integrations.disconnect.help", { name })}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>{t("admin.integrations.cancel")}</Button>
            <Button
              variant="destructive"
              disabled={typed.trim().toLowerCase() !== name.trim().toLowerCase()}
              loading={run.pending}
              onClick={async () => {
                const r = await run.run(code, typed);
                if (!r.ok) return;
                notify({ tone: "success", message: t("admin.integrations.disconnect.done", { name }) });
                router.push("/admin/integrations");
              }}
            >
              {t("admin.integrations.disconnect.button")}
            </Button>
          </>
        }
      >
        <div className="mt-5 grid gap-3">
          {inUse ? <p className="rounded-control bg-danger-tint px-3.5 py-2.5 text-small text-danger">{t("admin.integrations.disconnect.inUse", { name })}</p> : null}
          <KeyInput label={t("admin.integrations.disconnect.type", { name })} value={typed} onChange={setTyped} error={run.fieldErrors?.confirmName} />
          {run.error ? <p role="alert" className="text-small text-danger">{run.error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}

// ───────────────────────────── logs (A8) ─────────────────────────────

/** One row of the Logs tab; clicking it opens the call (what was sent and received, no secrets). */
export function CallRow({ code, call, when, statusLabel }: { code: string; call: IntegrationCall; when: string; statusLabel: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState<{ request: unknown; reply: unknown } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const show = async () => {
    setOpen(true);
    const r = await integrationLogAction(code, call.id);
    if (r.ok) setFull({ request: r.data.request, reply: r.data.reply });
    else setError(r.message);
  };
  return (
    <>
      <tr
        tabIndex={0}
        aria-label={t("admin.integrations.logs.open")}
        className="cursor-pointer border-t border-border/70 hover:bg-surface-subtle/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        onClick={() => { if (!open) void show(); }}
        onKeyDown={(event) => { if (event.key === "Enter" && !open) void show(); }}
      >
        <td className="whitespace-nowrap px-4 py-2.5 text-small text-ink-secondary">{when}</td>
        <td className="px-4 py-2.5 text-small">
          <span className="mr-2 rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">{call.method}</span>
          <span className="break-all font-mono text-caption text-ink">{call.path}</span>
        </td>
        <td className="px-4 py-2.5 text-small">
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", call.ok ? "bg-success-tint text-success" : "bg-danger-tint text-danger")}>{statusLabel}</span>
        </td>
        <td className="whitespace-nowrap px-4 py-2.5 text-right text-small tabular-nums text-ink-secondary">{call.durationMs !== null ? `${call.durationMs} ms` : "—"}</td>
        <td className="px-4 py-2.5 text-caption text-ink-subtle">
          {t(call.direction === "in" ? "admin.integrations.logs.received" : "admin.integrations.logs.sent")}
          {/* the details panel lives inside the row's last cell (a dialog is not allowed directly in a table body) */}
      {open ? (
        <span onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
        <SideSheet open onClose={() => setOpen(false)} title={`${call.method} ${call.path}`} closeLabel={t("admin.integrations.close")}>
          <div className="grid gap-4 text-small">
            <dl className="grid grid-cols-[120px_1fr] gap-x-3 gap-y-2">
              <dt className="text-ink-subtle">{t("admin.integrations.logs.when")}</dt><dd>{when}</dd>
              <dt className="text-ink-subtle">{t("admin.integrations.logs.status")}</dt><dd>{statusLabel}</dd>
              <dt className="text-ink-subtle">{t("admin.integrations.logs.reply")}</dt><dd>{call.durationMs !== null ? `${call.durationMs} ms` : "—"}</dd>
              {call.requestId ? <><dt className="text-ink-subtle">{t("admin.integrations.logs.requestId")}</dt><dd className="font-mono">{call.requestId}</dd></> : null}
              {call.error ? <><dt className="text-ink-subtle">{t("admin.integrations.logs.error")}</dt><dd className="text-danger">{call.error}</dd></> : null}
            </dl>
            {error ? <p role="alert" className="text-danger">{error}</p> : null}
            {full ? (
              <>
                <section>
                  <h3 className="mb-1 text-caption font-semibold uppercase tracking-wide text-ink-subtle">{t("admin.integrations.logs.requestTitle")}</h3>
                  <pre className="overflow-x-auto rounded-control bg-surface-subtle p-3 font-mono text-caption">{JSON.stringify(full.request, null, 2)}</pre>
                </section>
                <section>
                  <h3 className="mb-1 text-caption font-semibold uppercase tracking-wide text-ink-subtle">{t("admin.integrations.logs.replyTitle")}</h3>
                  <pre className="overflow-x-auto rounded-control bg-surface-subtle p-3 font-mono text-caption">{full.reply ? JSON.stringify(full.reply, null, 2) : "—"}</pre>
                </section>
                <p className="text-caption text-ink-subtle">{t("admin.integrations.logs.noSecrets")}</p>
              </>
            ) : !error ? (
              <p className="text-ink-subtle">{t("admin.integrations.loading")}</p>
            ) : null}
          </div>
        </SideSheet>
        </span>
      ) : null}
        </td>
      </tr>
    </>
  );
}
