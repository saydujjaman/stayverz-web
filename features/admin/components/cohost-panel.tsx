"use client";

import { Pencil, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { Avatar } from "@/components/admin/avatar";
import { SelectField } from "@/components/admin/form-controls";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { dayOf } from "@/lib/admin/format";
import { useI18n, useT } from "@/lib/i18n/client";
import type { CoHostLink } from "@/types/admin";
import { createCoHostForHostAction, setCoHostAction } from "../actions";

type Scope = CoHostLink["scope"];
const SCOPES: Scope[] = ["full", "calendar", "messages"];
type ListingOption = { id: string; title: string };

/** Which listings a co-host may manage: none ticked means all of the host's listings. */
function ListingPicker({ listings, value, onChange }: { listings: ListingOption[]; value: string[]; onChange: (value: string[]) => void }) {
  const t = useT();
  if (listings.length === 0) return <p className="text-caption text-ink-subtle">{t("admin.cohost.noListings")}</p>;
  return (
    <fieldset>
      <legend className="mb-1.5 text-small font-semibold text-ink">{t("admin.cohost.listings")}</legend>
      <p className="mb-2 text-caption text-ink-subtle">{t("admin.cohost.listingsHelp")}</p>
      <ul className="grid max-h-48 gap-1 overflow-y-auto rounded-tile border border-border p-2">
        {listings.map((listing) => (
          <li key={listing.id}>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-small text-ink hover:bg-surface-subtle">
              <input type="checkbox" checked={value.includes(listing.id)} onChange={(event) => onChange(event.target.checked ? [...value, listing.id] : value.filter((item) => item !== listing.id))} />
              <span className="truncate">{listing.title}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

const scopeOptions = (t: ReturnType<typeof useT>) => SCOPES.map((value) => ({ value, label: t(`admin.cohostScope.${value}`) }));
const toScope = (value: string): Scope => SCOPES.find((item) => item === value) ?? "calendar";

/** Co-host management for one host: who helps, with what permissions, on which listings. */
export function CoHostPanel({ hostId, links, listings, candidates, editable }: { hostId: string; links: CoHostLink[]; listings: ListingOption[]; candidates: { id: string; name: string }[]; editable: boolean }) {
  const t = useT();
  const { format } = useI18n();
  const own = links.filter((link) => link.hostId === hostId);
  const titleOf = (id: string) => listings.find((listing) => listing.id === id)?.title ?? id;
  const available = candidates.filter((candidate) => !own.some((link) => link.coHostId === candidate.id));
  return (
    <div className="grid gap-4">
      {editable ? (
        <div className="flex flex-wrap gap-2">
          <InviteCoHostButton hostId={hostId} listings={listings} />
          {available.length ? <GrantAccessButton hostId={hostId} candidates={available} listings={listings} /> : null}
        </div>
      ) : null}
      {own.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-tile border border-dashed border-border px-6 py-10 text-center">
          <Users className="size-6 text-ink-disabled" aria-hidden="true" />
          <p className="text-small font-semibold text-ink">{t("admin.users.noCoHosts")}</p>
          <p className="max-w-sm text-caption text-ink-subtle">{t("admin.cohost.emptyHelp")}</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {own.map((link) => {
            const scoped = link.listingIds ?? [];
            return (
              <li key={link.coHostId} className="rounded-tile border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={link.coHostName} size="md" />
                    <div className="min-w-0">
                      <Link href={`/admin/users/${link.coHostId}`} className="block truncate text-[15px] font-semibold text-ink hover:underline">{link.coHostName}</Link>
                      <p className="text-caption text-ink-subtle">{t("admin.cohost.since", { date: format.date(dayOf(link.since), "dayMonthYear") })}</p>
                    </div>
                  </div>
                  {editable ? (
                    <div className="flex flex-wrap gap-2">
                      <EditAccessButton hostId={hostId} link={link} listings={listings} />
                      <ActionButton action={setCoHostAction.bind(null, hostId, link.coHostId, null)} label={t("admin.users.removeAccess")} confirmTitle={t("admin.users.removeAccessTitle", { name: link.coHostName })} reason="required" variant="danger" successMessage={t("admin.users.accessRemoved")} />
                    </div>
                  ) : null}
                </div>
                <div className="mt-3 grid gap-2 border-t border-border pt-3 text-small sm:grid-cols-[140px_1fr]">
                  <span className="text-ink-subtle">{t("admin.users.accessScope")}</span>
                  <span><span className="rounded-full bg-teal-tint px-2 py-0.5 text-caption font-semibold text-teal-strong">{t(`admin.cohostScope.${link.scope}`)}</span></span>
                  <span className="text-ink-subtle">{t("admin.cohost.listings")}</span>
                  {scoped.length === 0 ? (
                    <span className="text-ink">{t("admin.cohost.allListings", { count: format.number(listings.length) })}</span>
                  ) : (
                    <ul className="flex flex-wrap gap-1.5">
                      {scoped.map((id) => <li key={id}><Link href={`/admin/listings/${id}`} className="inline-block max-w-[240px] truncate rounded-full bg-surface-subtle px-2.5 py-0.5 text-caption text-ink hover:underline">{titleOf(id)}</Link></li>)}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function EditAccessButton({ hostId, link, listings }: { hostId: string; link: CoHostLink; listings: ListingOption[] }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<Scope>(link.scope);
  const [picked, setPicked] = useState<string[]>(link.listingIds ?? []);
  const [reason, setReason] = useState("");
  const { run, pending, error, reset } = useAction(setCoHostAction);
  const close = () => {
    setOpen(false);
    reset();
  };
  return (
    <>
      <Button size="sm" variant="secondary" leadingIcon={<Pencil className="size-4" aria-hidden="true" />} onClick={() => setOpen(true)}>{t("admin.cohost.editPermissions")}</Button>
      <Dialog
        open={open}
        onClose={close}
        title={t("admin.cohost.editTitle", { name: link.coHostName })}
        footer={
          <>
            <Button variant="secondary" onClick={close}>{t("admin.actions.cancel")}</Button>
            <Button
              loading={pending}
              onClick={async () => {
                const outcome = await run(hostId, link.coHostId, scope, reason, picked);
                if (outcome.ok) {
                  close();
                  notify({ tone: "success", message: t("admin.cohost.updated") });
                  router.refresh();
                }
              }}
            >
              {t("admin.actions.saveChanges")}
            </Button>
          </>
        }
      >
        <div className="mt-4 grid gap-4">
          <SelectField label={t("admin.users.accessScope")} value={scope} onChange={(event) => setScope(toScope(event.target.value))} options={scopeOptions(t)} />
          <ListingPicker listings={listings} value={picked} onChange={setPicked} />
          <Input label={t("admin.actions.reasonOptional")} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} />
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}

function GrantAccessButton({ hostId, candidates, listings }: { hostId: string; candidates: { id: string; name: string }[]; listings: ListingOption[] }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [coHostId, setCoHostId] = useState(candidates[0]?.id ?? "");
  const [scope, setScope] = useState<Scope>("calendar");
  const [picked, setPicked] = useState<string[]>([]);
  const { run, pending, error, reset } = useAction(setCoHostAction);
  const close = () => {
    setOpen(false);
    reset();
  };
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>{t("admin.cohost.addExisting")}</Button>
      <Dialog
        open={open}
        onClose={close}
        title={t("admin.cohost.addExisting")}
        footer={
          <>
            <Button variant="secondary" onClick={close}>{t("admin.actions.cancel")}</Button>
            <Button
              loading={pending}
              disabled={!coHostId}
              onClick={async () => {
                const outcome = await run(hostId, coHostId, scope, "", picked);
                if (outcome.ok) {
                  close();
                  notify({ tone: "success", message: t("admin.users.accessGranted") });
                  router.refresh();
                }
              }}
            >
              {t("admin.users.grantAccess")}
            </Button>
          </>
        }
      >
        <div className="mt-4 grid gap-4">
          <SelectField label={t("roles.co_host")} value={coHostId} onChange={(event) => setCoHostId(event.target.value)} options={candidates.map((candidate) => ({ value: candidate.id, label: candidate.name }))} />
          <SelectField label={t("admin.users.accessScope")} value={scope} onChange={(event) => setScope(toScope(event.target.value))} options={scopeOptions(t)} />
          <ListingPicker listings={listings} value={picked} onChange={setPicked} />
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}

/** Creates a new co-host account (email invite, no password) already linked to this host. */
function InviteCoHostButton({ hostId, listings }: { hostId: string; listings: ListingOption[] }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", city: "" });
  const [scope, setScope] = useState<Scope>("calendar");
  const [picked, setPicked] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const { run, pending, error, fieldErrors, reset } = useAction(createCoHostForHostAction);
  const close = () => {
    setOpen(false);
    reset();
  };
  const field = (key: keyof typeof form, label: string, type = "text") => (
    <Input label={label} type={type} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} error={fieldErrors[key]} maxLength={120} />
  );
  return (
    <>
      <Button size="sm" leadingIcon={<UserPlus className="size-4" aria-hidden="true" />} onClick={() => setOpen(true)}>
        {t("admin.users.createCoHostForHost")}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={t("admin.users.createCoHostForHost")}
        description={t("admin.users.createCoHostHelp")}
        className="desktop:w-[min(560px,calc(100vw-48px))]"
        footer={
          <>
            <Button variant="secondary" onClick={close}>{t("admin.actions.cancel")}</Button>
            <Button
              loading={pending}
              onClick={async () => {
                const outcome = await run(hostId, form, scope, reason, picked);
                if (outcome.ok) {
                  close();
                  setForm({ name: "", email: "", phone: "", city: "" });
                  setReason("");
                  setPicked([]);
                  notify({ tone: "success", message: t("admin.users.created", { email: form.email }) });
                  router.refresh();
                }
              }}
            >
              {t("admin.users.createAndInvite")}
            </Button>
          </>
        }
      >
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {field("name", t("admin.users.fullName"))}
          {field("email", t("admin.users.email"), "email")}
          {field("phone", t("admin.users.phoneOptional"), "tel")}
          {field("city", t("admin.users.city"))}
          <SelectField className="sm:col-span-2" label={t("admin.users.accessScope")} value={scope} onChange={(event) => setScope(toScope(event.target.value))} options={scopeOptions(t)} />
          <div className="sm:col-span-2"><ListingPicker listings={listings} value={picked} onChange={setPicked} /></div>
          <Input className="sm:col-span-2" label={t("admin.actions.reasonOptional")} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} />
          <p className="text-caption text-ink-subtle sm:col-span-2">{t("admin.users.inviteNotice")}</p>
          {error ? <p role="alert" className="text-small text-danger sm:col-span-2">{error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}
