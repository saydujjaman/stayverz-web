"use client";

import { Check, ChevronRight, Plus, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { submitPageFormAction } from "@/features/pages/actions";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { BlockRow, ConfirmDialog, FormButton, PageBlock, PageView } from "@/types/page";
import { Banner, BoxField, OptionCard } from "./form";
import { ListCard } from "./list";
import { HostPage, PageHeader, Section } from "./page";
import { rowIcons } from "./row-icons";
import { StatCard, StatGrid } from "./stat-card";
import { SuggestionCard } from "./suggestion-card";
import { Tag } from "./tag";

type FormValues = Record<string, string | string[]>;

function initialValues(blocks: readonly PageBlock[]): FormValues {
  const values: FormValues = {};
  for (const block of blocks) {
    if (block.kind === "options") values[block.name] = block.value;
    if (block.kind === "fields") for (const field of block.fields) values[field.name] = field.value;
    if (block.kind === "chips") values[block.name] = block.selected;
    if (block.kind === "ratings") for (const item of block.items) values[item.name] = String(item.value);
    if (block.kind === "matrix") {
      for (const row of block.rows) {
        values[row.name] = block.columns.filter((_, index) => row.values[index]).map((column) => column.toLowerCase());
      }
    }
    if (block.kind === "rows") {
      for (const row of block.rows) {
        if (row.trailing.kind === "toggle" && row.trailing.formId === null) values[row.trailing.name] = row.trailing.value ? "on" : "off";
      }
    }
  }
  return values;
}

/** Renders a backend-described host screen in the handoff's layout. */
export function PageViewScreen({ view, lead, trail }: { view: PageView; lead?: ReactNode; trail?: ReactNode }) {
  const [values, setValues] = useState<FormValues>(() => initialValues(view.blocks));
  const [pendingIntent, setPendingIntent] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [dialog, setDialog] = useState<ConfirmDialog | null>(null);
  const { notify } = useToast();
  const router = useRouter();

  const setValue = (name: string, value: string | string[]) => setValues((current) => ({ ...current, [name]: value }));

  const submit = (formId: string, intent: string, payload: FormValues) => {
    setPendingIntent(intent);
    startTransition(async () => {
      const result = await submitPageFormAction(formId, intent, payload);
      setPendingIntent(null);
      if (!result.ok) {
        notify({ tone: "error", message: result.message });
        return;
      }
      notify({ tone: "success", message: result.data.message });
      setDialog(null);
      if (result.data.redirectTo) router.push(result.data.redirectTo);
      else router.refresh();
    });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!view.form) return;
    const native = event.nativeEvent;
    const submitter = "submitter" in native ? native.submitter : null;
    const intent = submitter instanceof HTMLButtonElement && submitter.value ? submitter.value : "submit";
    submit(view.form.id, intent, values);
  };

  const actions = view.form ? <FormButtons buttons={view.form.buttons} pendingIntent={pendingIntent} /> : null;
  const hasInlineActions = view.blocks.some((block) => block.kind === "actions");

  const content = (
    <>
      {view.blocks.map((block, index) => (
        <BlockView
          key={`${block.kind}-${index}`}
          block={block}
          values={values}
          setValue={setValue}
          actions={actions}
          onToggleSave={(formId, name, value) => submit(formId, name, { [name]: value ? "on" : "off" })}
          onDialog={setDialog}
        />
      ))}
      {actions && !hasInlineActions ? <FormFooter>{actions}</FormFooter> : null}
    </>
  );

  return (
    <HostPage>
      <PageHeader
        back={view.back ?? undefined}
        title={
          <>
            {view.eyebrow ? (
              <span
                className={cn(
                  "mb-1.5 block text-small font-semibold tracking-normal",
                  view.eyebrow.tone === "danger" ? "text-danger" : "text-primary-strong",
                )}
              >
                {view.eyebrow.text}
              </span>
            ) : null}
            {view.title}
          </>
        }
        subtitle={view.subtitle ?? undefined}
        actions={
          view.headerAction ? (
            <ButtonLink href={view.headerAction.href} size="sm" className="h-[37px] px-4 text-body" leadingIcon={<Plus className="size-4" aria-hidden="true" />}>
              {view.headerAction.label}
            </ButtonLink>
          ) : undefined
        }
      />
      {lead}
      <SuggestionCard suggestion={view.assistant} />
      {view.form ? (
        <form onSubmit={onSubmit} noValidate>
          {content}
        </form>
      ) : (
        content
      )}
      {trail}
      <Dialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog?.title ?? ""}
        description={dialog?.body}
        footer={
          dialog ? (
            <>
              <Button variant="secondary" onClick={() => setDialog(null)}>
                {dialog.cancelLabel}
              </Button>
              <Button
                variant={dialog.tone === "danger" ? "danger" : "primary"}
                loading={pendingIntent === dialog.intent}
                onClick={() => {
                  const payload: FormValues = {};
                  if (dialog.field) payload[dialog.field.name] = typeof values[dialog.field.name] === "string" ? String(values[dialog.field.name]) : "";
                  submit(dialog.formId, dialog.intent, payload);
                }}
              >
                {dialog.confirmLabel}
              </Button>
            </>
          ) : null
        }
      >
        {dialog?.field ? (
          <BoxField
            className="mt-4"
            label={dialog.field.label}
            placeholder={dialog.field.placeholder}
            value={typeof values[dialog.field.name] === "string" ? String(values[dialog.field.name]) : ""}
            onChange={(event) => setValue(dialog.field?.name ?? "", event.target.value)}
          />
        ) : null}
      </Dialog>
    </HostPage>
  );
}

function FormFooter({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-[calc(var(--spacing-bottom-nav)+env(safe-area-inset-bottom))] z-10 -mx-4 mt-6 border-t border-border bg-surface px-4 py-3 desktop:static desktop:mx-0 desktop:bg-transparent desktop:px-0 desktop:pb-0 desktop:pt-4">
      <div className="flex flex-wrap items-center justify-end gap-3">{children}</div>
    </div>
  );
}

const buttonStyle: Record<FormButton["style"], "ghost" | "secondary" | "danger" | "primary"> = {
  text: "ghost",
  outline: "secondary",
  "danger-outline": "danger",
  primary: "primary",
};

function FormButtons({ buttons, pendingIntent }: { buttons: readonly FormButton[]; pendingIntent: string | null }) {
  return (
    <>
      {buttons.map((button) =>
        button.kind === "link" && button.href ? (
          <ButtonLink key={button.label} href={button.href} variant={buttonStyle[button.style]}>
            {button.label}
          </ButtonLink>
        ) : (
          <Button
            key={button.label}
            type="submit"
            name="intent"
            value={button.intent ?? "submit"}
            variant={buttonStyle[button.style]}
            loading={pendingIntent !== null && pendingIntent === (button.intent ?? "submit")}
          >
            {button.label}
          </Button>
        ),
      )}
    </>
  );
}

interface BlockViewProps {
  block: PageBlock;
  values: FormValues;
  setValue: (name: string, value: string | string[]) => void;
  actions: ReactNode;
  onToggleSave: (formId: string, name: string, value: boolean) => void;
  onDialog: (dialog: ConfirmDialog) => void;
}

function BlockView({ block, values, setValue, actions, onToggleSave, onDialog }: BlockViewProps) {
  const { t, format } = useI18n();
  if (block.kind === "segments") {
    return (
      <nav aria-label={t("common.sections")} className="-mx-4 mt-6 overflow-x-auto px-4">
        <ul className="inline-flex gap-1 rounded-control bg-surface-subtle p-1">
          {block.items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center whitespace-nowrap rounded-sm px-3.5 text-body transition-colors",
                  item.active ? "bg-surface font-medium text-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--color-ink)_8%,transparent)]" : "text-ink-subtle hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  if (block.kind === "actions") return <FormFooter>{actions}</FormFooter>;

  const wrap = (children: ReactNode) =>
    block.title ? (
      <Section
        title={block.title}
        description={block.description ?? undefined}
        action={block.action ? <Link href={block.action.href} className="text-body font-semibold text-primary hover:text-primary-strong">{block.action.label}</Link> : undefined}
      >
        {children}
      </Section>
    ) : (
      <div className="mt-6">{children}</div>
    );

  switch (block.kind) {
    case "stats":
      return wrap(
        <StatGrid columns={block.stats.length >= 4 ? 4 : 3}>
          {block.stats.map((stat) => (
            <StatCard key={stat.label} label={stat.label} value={stat.value} note={stat.note} />
          ))}
        </StatGrid>,
      );
    case "rows":
      return wrap(
        <ListCard>
          {block.rows.map((row) => (
            <RowView key={row.id} row={row} values={values} setValue={setValue} onToggleSave={onToggleSave} onDialog={onDialog} />
          ))}
        </ListCard>,
      );
    case "money":
      return wrap(
        <div className="rounded-tile border border-border bg-surface px-4 py-1">
          {block.lines.map((line) => (
            <div key={line.label} className="flex min-h-[46px] items-center justify-between gap-4 py-2 text-body">
              <span className={cn("text-ink", line.strong && "font-medium")}>{line.label}</span>
              <span
                className={cn(
                  "shrink-0 font-semibold",
                  line.tone === "danger" ? "text-danger" : line.tone === "success" ? "text-success" : "text-ink",
                )}
              >
                {format.money(line.amount)}
              </span>
            </div>
          ))}
        </div>,
      );
    case "options":
      return wrap(
        <div className={cn("grid gap-3", block.columns === 3 ? "desktop:grid-cols-3" : "desktop:grid-cols-2")}>
          {block.options.map((option) => (
            <OptionCard
              key={option.value}
              name={block.name}
              value={option.value}
              checked={values[block.name] === option.value}
              onChange={(value) => setValue(block.name, value)}
              title={option.title}
              description={option.description ?? undefined}
            />
          ))}
        </div>,
      );
    case "fields":
      return wrap(
        <div className="grid gap-3 desktop:grid-cols-2">
          {block.fields.map((field) => (
            <BoxField
              key={field.name}
              className={field.span === 2 ? "desktop:col-span-2" : undefined}
              label={field.label}
              name={field.name}
              placeholder={field.placeholder ?? undefined}
              value={typeof values[field.name] === "string" ? String(values[field.name]) : ""}
              readOnly={field.readOnly}
              onChange={(event) => setValue(field.name, event.target.value)}
            />
          ))}
        </div>,
      );
    case "chips": {
      const selected = Array.isArray(values[block.name]) ? values[block.name] : [];
      return wrap(
        <div className="flex flex-wrap gap-2" role="group" aria-label={block.title ?? undefined}>
          {block.options.map((option) => {
            const on = Array.isArray(selected) && selected.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setValue(
                    block.name,
                    on ? (Array.isArray(selected) ? selected.filter((value) => value !== option.value) : []) : [...(Array.isArray(selected) ? selected : []), option.value],
                  )
                }
                className={cn(
                  "inline-flex h-[34px] items-center gap-1.5 rounded-full border px-3.5 text-[14px] transition-colors",
                  on ? "border-primary bg-primary-tint font-medium text-primary-strong" : "border-border bg-surface text-ink hover:bg-surface-subtle",
                )}
              >
                {on ? <Check className="size-3.5" aria-hidden="true" /> : null}
                {option.label}
              </button>
            );
          })}
        </div>,
      );
    }
    case "banner":
      return (
        <Banner tone={block.tone} icon={block.icon} className="mt-6">
          {block.text}
        </Banner>
      );
    case "quote":
      return wrap(
        <div className="rounded-tile bg-surface-subtle px-4 py-3.5">
          <p className="text-body text-ink-secondary">{block.text}</p>
          <p className="mt-1.5 text-small text-ink-subtle">{block.meta}</p>
        </div>,
      );
    case "linkbar":
      return (
        <div className="mt-6 flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-control border border-border bg-surface px-4 py-2.5">
          <p className="text-body text-ink-secondary">{block.text}</p>
          <Link href={block.link.href} className="text-body font-semibold text-primary hover:text-primary-strong">
            {block.link.label}
          </Link>
        </div>
      );
    case "ratings":
      return wrap(
        <div className="rounded-tile border border-border bg-surface px-4 py-1">
          {block.items.map((item) => (
            <StarRating key={item.name} label={item.label} value={Number(values[item.name] ?? item.value)} onChange={(value) => setValue(item.name, String(value))} />
          ))}
          {block.answer ? (
            <div className="flex min-h-[47px] items-center justify-between gap-4 py-2 text-body text-ink">
              {block.answer.label}
              <Tag tone={block.answer.tag.tone}>{block.answer.tag.label}</Tag>
            </div>
          ) : null}
        </div>,
      );
    case "photos":
      return wrap(
        <div className="grid grid-cols-2 gap-3 desktop:grid-cols-4">
          {block.items.map((photo) => (
            <figure key={photo.id}>
              <div className="relative aspect-[216/150] overflow-hidden rounded-control bg-border">
                {photo.src ? <Image src={photo.src} alt={photo.label} fill sizes="(min-width: 900px) 216px, 45vw" className="object-cover" /> : null}
                {photo.flag ? <Tag tone={photo.flag.tone} className="absolute left-2 top-2">{photo.flag.label}</Tag> : null}
              </div>
              <figcaption className="mt-1.5 text-small text-ink">{photo.label}</figcaption>
            </figure>
          ))}
          {block.addLabel ? (
            <label className="flex aspect-[216/150] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-control border border-dashed border-border-strong text-small font-semibold text-primary focus-within:ring-[3px] focus-within:ring-primary-tint hover:bg-surface-subtle">
              <Plus className="size-5" aria-hidden="true" />
              {block.addLabel}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) onToggleSave("photos.add", "photo", true);
                  event.target.value = "";
                }}
              />
            </label>
          ) : null}
        </div>,
      );
    case "matrix":
      return wrap(
        <div className="rounded-tile border border-border bg-surface px-4 pb-1 pt-4">
          <div className="flex justify-end gap-0 pr-0 text-small text-ink-secondary" aria-hidden="true">
            {block.columns.map((column) => (
              <span key={column} className="w-12 text-center">
                {column}
              </span>
            ))}
          </div>
          {block.rows.map((row) => {
            const Icon = rowIcons[row.icon];
            const selected = Array.isArray(values[row.name]) ? values[row.name] : [];
            return (
              <div key={row.name} className="flex min-h-[65px] items-center gap-3 py-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-ink-secondary" aria-hidden="true">
                  <Icon className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body leading-5 text-ink">{row.title}</span>
                  <span className="mt-0.5 block text-small text-ink-subtle">{row.subtitle}</span>
                </span>
                {block.columns.map((column) => {
                  const key = column.toLowerCase();
                  const on = Array.isArray(selected) && selected.includes(key);
                  return (
                    <span key={column} className="flex w-12 justify-center">
                      <input
                        type="checkbox"
                        aria-label={t("common.byColumn", { row: row.title, column })}
                        checked={on}
                        onChange={() =>
                          setValue(row.name, on ? (Array.isArray(selected) ? selected.filter((value) => value !== key) : []) : [...(Array.isArray(selected) ? selected : []), key])
                        }
                        className="size-5 cursor-pointer appearance-none rounded-[5px] border-[1.5px] border-ink-disabled bg-surface bg-center bg-no-repeat checked:border-primary checked:bg-primary checked:bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22white%22 stroke-width=%223%22><path d=%22M5 12l5 5L20 7%22/></svg>')] checked:bg-[length:14px]"
                      />
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>,
      );
    case "profile":
      return (
        <div className="mt-6 flex items-center gap-5 rounded-tile border border-border bg-surface px-5 py-5">
          <div className="relative size-20 shrink-0 overflow-hidden rounded-full bg-border desktop:size-24">
            {block.photo ? <Image src={block.photo} alt="" fill sizes="96px" className="object-cover" /> : null}
          </div>
          <div className="min-w-0">
            <p className="text-[20px] font-semibold leading-7 text-ink">{block.name}</p>
            <p className="mt-0.5 text-body text-ink-subtle">{block.subtitle}</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {block.tags.map((tag) => (
                <Tag key={tag.label} tone={tag.tone}>
                  {tag.label}
                </Tag>
              ))}
            </div>
          </div>
        </div>
      );
    case "review":
      return wrap(
        <div className="rounded-tile bg-surface-subtle px-4 py-3.5">
          <p className="flex flex-wrap items-center gap-2 text-body font-semibold text-ink">
            {block.review.author} · {block.review.stars} stars
            <Stars value={block.review.stars} />
          </p>
          <p className="mt-1.5 text-body text-ink-secondary">{block.review.text}</p>
          <p className="mt-1.5 text-small text-ink-subtle">{block.review.meta}</p>
        </div>,
      );
  }
}

function RowView({
  row,
  values,
  setValue,
  onToggleSave,
  onDialog,
}: {
  row: BlockRow;
  values: FormValues;
  setValue: (name: string, value: string | string[]) => void;
  onToggleSave: (formId: string, name: string, value: boolean) => void;
  onDialog: (dialog: ConfirmDialog) => void;
}) {
  const { format } = useI18n();
  const Icon = row.icon ? rowIcons[row.icon] : null;
  const trailing = row.trailing;
  const linkWholeRow = row.href !== null && (trailing.kind === "tag" || trailing.kind === "chevron" || trailing.kind === "none" || trailing.kind === "text" || trailing.kind === "amount");

  const leading = row.thumbnail ? (
    <span className="relative h-16 w-[88px] shrink-0 overflow-hidden rounded-sm bg-border">
      {row.thumbnail.src ? <Image src={row.thumbnail.src} alt={row.thumbnail.alt} fill sizes="88px" className="object-cover" /> : null}
    </span>
  ) : row.avatar ? (
    <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-subtle text-small font-medium text-ink-secondary">
      {row.avatar.src ? <Image src={row.avatar.src} alt="" fill sizes="36px" className="object-cover" /> : row.avatar.initials}
    </span>
  ) : Icon ? (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-ink-secondary" aria-hidden="true">
      <Icon className="size-[18px]" />
    </span>
  ) : null;

  const body = (
    <>
      {leading}
      <span className="min-w-0 flex-1">
        <span className={cn("block text-body leading-5", row.titleTone === "danger" ? "text-danger" : "text-ink")}>{row.title}</span>
        {row.subtitle ? <span className="mt-0.5 block text-small leading-[18px] text-ink-subtle">{row.subtitle}</span> : null}
      </span>
    </>
  );

  let end: ReactNode = null;
  switch (trailing.kind) {
    case "link":
      end = (
        <Link href={trailing.link.href} className={cn("shrink-0 text-body font-semibold", trailing.tone === "danger" ? "text-danger" : "text-primary hover:text-primary-strong")}>
          {trailing.link.label}
        </Link>
      );
      break;
    case "links":
      end = (
        <span className="flex shrink-0 flex-wrap justify-end gap-x-4 gap-y-1">
          {trailing.links.map((link) => (
            <Link key={link.label} href={link.href} className="text-body font-semibold text-primary hover:text-primary-strong">
              {link.label}
            </Link>
          ))}
        </span>
      );
      break;
    case "tag":
      end = <Tag tone={trailing.tag.tone}>{trailing.tag.label}</Tag>;
      break;
    case "tag-link":
      end = (
        <span className="flex shrink-0 items-center gap-3">
          <Tag tone={trailing.tag.tone}>{trailing.tag.label}</Tag>
          <Link href={trailing.link.href} className="text-body font-semibold text-primary hover:text-primary-strong">
            {trailing.link.label}
          </Link>
        </span>
      );
      break;
    case "amount":
      end = (
        <span className={cn("shrink-0 text-body font-semibold", trailing.tone === "danger" ? "text-danger" : trailing.tone === "success" ? "text-success" : "text-ink")}>
          {format.money(trailing.amount)}
        </span>
      );
      break;
    case "text":
      end = <span className="shrink-0 text-body font-medium text-ink">{trailing.text}</span>;
      break;
    case "chevron":
      end = null;
      break;
    case "toggle": {
      const formId = trailing.formId;
      const name = trailing.name;
      const current = formId === null ? values[name] === "on" : trailing.value;
      end = (
        <ToggleSwitch
          label={row.title}
          checked={formId === null ? current : undefined}
          defaultChecked={formId === null ? undefined : trailing.value}
          onChange={(next) => {
            if (formId === null) setValue(name, next ? "on" : "off");
            else onToggleSave(formId, name, next);
          }}
        />
      );
      break;
    }
    case "dialog":
      end = (
        <button
          type="button"
          onClick={() => onDialog(trailing.dialog)}
          className={cn("shrink-0 text-body font-semibold", trailing.tone === "danger" ? "text-danger" : "text-primary hover:text-primary-strong")}
        >
          {trailing.label}
        </button>
      );
      break;
    case "none":
      end = null;
      break;
  }

  const chevron = trailing.kind === "chevron";
  const className = "flex min-h-[65px] items-center gap-3 py-3";
  if (linkWholeRow && row.href) {
    return (
      <Link href={row.href} className={cn(className, "-mx-4 px-4 transition-colors hover:bg-surface-subtle")}>
        {body}
        {end}
        {chevron ? <ChevronMark /> : null}
      </Link>
    );
  }
  return (
    <div className={className}>
      {body}
      {end}
      {chevron ? <ChevronMark /> : null}
    </div>
  );
}

function ChevronMark() {
  return <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />;
}

function ToggleSwitch({
  label,
  checked,
  defaultChecked,
  onChange,
}: {
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const [internal, setInternal] = useState(defaultChecked ?? false);
  const on = checked ?? internal;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => {
        if (checked === undefined) setInternal(!on);
        onChange(!on);
      }}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint",
        on ? "bg-primary" : "bg-ink-disabled",
      )}
    >
      <span aria-hidden="true" className={cn("inline-block size-5 rounded-full bg-surface transition-transform", on ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}

function Stars({ value }: { value: number }) {
  const { t, format } = useI18n();
  return (
    <span className="inline-flex gap-1" aria-label={t("common.outOfFive", { value: format.number(value) })}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} className={cn("size-4", star <= value ? "fill-star text-star" : "fill-border text-border")} aria-hidden="true" />
      ))}
    </span>
  );
}

function StarRating({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const { t, format } = useI18n();
  return (
    <div className="flex min-h-[47px] items-center justify-between gap-4 py-2">
      <span className="text-body text-ink">{label}</span>
      <span className="inline-flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={star === value}
            aria-label={star === 1 ? t("common.star") : t("common.stars", { count: format.number(star) })}
            onClick={() => onChange(star)}
            className="rounded-sm"
          >
            <Star className={cn("size-[18px]", star <= value ? "fill-star text-star" : "fill-border text-border")} aria-hidden="true" />
          </button>
        ))}
      </span>
    </div>
  );
}
