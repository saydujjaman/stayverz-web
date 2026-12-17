"use client";

/*
 * File: features/admin/components/add-new.tsx — "Add new" → "Add to Stayverz" (web Sprint 16, Figma Dec 2026).
 *
 * Why: everything staff can create, in one place. The dialog lists 15 things in four groups (People; Stays and
 * bookings; Money and support; Growth and website). Clicking one:
 *   - without the permission for it: a clear message says so (nothing opens)
 *   - User, Co-host, Staff member, Property: opens its form here
 *       User          full name, mobile (they sign in with a code sent to it), optional email, account type
 *                     (guest, host, service provider), send the invite now by SMS and email
 *       Co-host       host, the co-host's mobile or email (an existing member), which listings, what they may do;
 *                     co-hosts never see or change payout details
 *       Staff member  work email of an existing account (allowed domains only) and a role; they must set up
 *                     two-step sign-in before they can open anything
 *       Property      choose the host (verified hosts first; an unverified host gets a draft only), then the
 *                     basics (type, title, place, description); opens the new draft listing
 *   - everything else: opens its existing page (Book for guest, New coupon …); items without a page yet say so
 * Web Sprint 18: AddFormButton opens one of the four forms straight from a page (Users, Staff & roles, Listings).
 * Server actions: features/admin/add-new-actions.ts. Permissions come from the page (the person's console permissions).
 */
import { Bell, Building2, CalendarPlus, CalendarX2, Check, CircleUser, FileText, Handshake, Headset, House, ImageIcon, Info, LineChart, Megaphone, Plus, Search, ShieldCheck, Tag, Upload, Users, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { addCohostAction, addPropertyAction, addUserAction, hostListingsAction, inviteStaffAction, searchHostsAction, staffRolesAction } from "@/features/admin/add-new-actions";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import type { AccountType, CohostPermissions, HostOption } from "@/services/stayverz/add-new";

/** The 15 things, by group. `form` opens a dialog here; `href` opens a page; neither: not available yet. */
export const ADD_ITEMS = [
  { group: "people", key: "user", icon: CircleUser, form: true },
  { group: "people", key: "cohost", icon: Users, form: true },
  { group: "people", key: "staff", icon: ShieldCheck, form: true },
  { group: "stays", key: "property", icon: Building2, form: true },
  { group: "stays", key: "listing", icon: House, href: "/admin/listings" },
  { group: "stays", key: "booking", icon: CalendarPlus, href: "/admin/reservations/new" },
  { group: "stays", key: "block", icon: CalendarX2, href: "/admin/calendar" },
  { group: "money", key: "support", icon: Headset, href: "/admin/support" },
  { group: "money", key: "invoice", icon: FileText },
  { group: "money", key: "settlement", icon: Upload },
  { group: "growth", key: "campaign", icon: Megaphone, href: "/admin/promos/new" },
  { group: "growth", key: "coupon", icon: Tag, href: "/admin/coupons/new" },
  { group: "growth", key: "partner", icon: Handshake, href: "/admin/providers" },
  { group: "growth", key: "page", icon: ImageIcon, href: "/admin/content/new" },
  { group: "growth", key: "report", icon: LineChart, href: "/admin/reports" },
] as const satisfies readonly { group: string; key: string; icon: LucideIcon; form?: boolean; href?: string }[];

export type AddItemKey = (typeof ADD_ITEMS)[number]["key"];
const GROUPS = ["people", "stays", "money", "growth"] as const;

/** Puts a mobile number in the usual Bangladeshi shape for display. */
const formatPhone = (p: string | null) => p ?? "";

export function AddNewButton({ allowed }: { allowed: Record<AddItemKey, boolean> }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [denied, setDenied] = useState<AddItemKey | null>(null);
  const [form, setForm] = useState<"user" | "cohost" | "staff" | "property" | null>(null);
  const [userType, setUserType] = useState<AccountType>("guest");
  const [hosts, setHosts] = useState<HostOption[]>([]);
  const [hostTotal, setHostTotal] = useState(0);
  const [roles, setRoles] = useState<{ code: string; name: string }[]>([]);
  const [soon, setSoon] = useState<AddItemKey | null>(null);

  /** Loads the first hosts for the host picker (when a form that needs it opens). */
  const loadHosts = async () => {
    const r = await searchHostsAction("");
    if (r.ok) {
      setHosts(r.data.items);
      setHostTotal(r.data.total);
    }
  };

  const choose = async (item: (typeof ADD_ITEMS)[number]) => {
    setSoon(null);
    if (!allowed[item.key]) {
      // no permission: say so and stay in the dialog
      setDenied(item.key);
      return;
    }
    setDenied(null);
    if ("href" in item && item.href) {
      setOpen(false);
      router.push(item.href);
      return;
    }
    if (!("form" in item)) {
      setSoon(item.key);
      return;
    }
    setOpen(false);
    if (item.key === "user") {
      setUserType("guest");
      setForm("user");
    } else if (item.key === "staff") {
      setForm("staff");
      const r = await staffRolesAction();
      if (r.ok) setRoles(r.data);
    } else {
      setForm(item.key as "cohost" | "property");
      await loadHosts();
    }
  };

  return (
    <>
      <Button size="sm" onClick={() => { setDenied(null); setSoon(null); setOpen(true); }} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>
        {t("admin.dash.addNew")}
      </Button>

      <Dialog open={open} onClose={() => setOpen(false)} title={t("admin.addNew.title")} description={t("admin.addNew.help")} className="desktop:w-[min(760px,calc(100vw-48px))]">
        <div className="mt-5 grid gap-5">
          {/* the message when the person may not add the item they clicked */}
          {denied ? (
            <p role="alert" className="flex items-start gap-2 rounded-control bg-danger-tint px-3.5 py-2.5 text-small text-danger">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {t("admin.addNew.noPermission", { item: t(`admin.addNew.item.${denied}` as MessageKey) })}
            </p>
          ) : null}
          {soon ? (
            <p role="status" className="flex items-start gap-2 rounded-control bg-surface-subtle px-3.5 py-2.5 text-small text-ink-secondary">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {t("admin.addNew.comingSoon", { item: t(`admin.addNew.item.${soon}` as MessageKey) })}
            </p>
          ) : null}
          {GROUPS.map((group) => (
            <section key={group}>
              <h3 className="mb-2 text-caption font-semibold uppercase tracking-wide text-ink-subtle">{t(`admin.addNew.group.${group}` as MessageKey)}</h3>
              <div className="grid gap-2 tablet:grid-cols-3">
                {ADD_ITEMS.filter((i) => i.group === group).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => void choose(item)}
                    aria-disabled={!allowed[item.key]}
                    className={cn("flex items-center gap-3 rounded-tile border border-border/80 px-3 py-2.5 text-left hover:bg-surface-subtle/70", !allowed[item.key] && "opacity-60")}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-control bg-surface-subtle text-ink-secondary"><item.icon className="size-4" aria-hidden="true" /></span>
                    <span className="min-w-0">
                      <span className="block text-small font-semibold text-ink">{t(`admin.addNew.item.${item.key}` as MessageKey)}</span>
                      <span className="block truncate text-caption text-ink-subtle">{t(`admin.addNew.desc.${item.key}` as MessageKey)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </Dialog>

      <AddUserForm open={form === "user"} onClose={() => setForm(null)} initialType={userType} />
      <AddCohostForm open={form === "cohost"} onClose={() => setForm(null)} hosts={hosts} hostTotal={hostTotal} />
      <InviteStaffForm open={form === "staff"} onClose={() => setForm(null)} roles={roles} />
      <AddPropertyFlow
        open={form === "property"}
        onClose={() => setForm(null)}
        hosts={hosts}
        hostTotal={hostTotal}
        canAddUser={allowed.user}
        onAddHost={() => {
          // "Add new host": the Add user form with Host chosen
          setUserType("host");
          setForm("user");
        }}
      />
    </>
  );
}

// ─────────────────── one form straight from a page (web Sprint 18) ───────────────────

/** The forms a page button can open without the "Add new" list. */
export type AddFormKey = "user" | "cohost" | "staff" | "property";

const FORM_ICON: Record<AddFormKey, LucideIcon> = { user: CircleUser, cohost: Users, staff: ShieldCheck, property: Building2 };

/**
 * A page's own "Add user" / "Add co-host" / "Invite staff" / "Add property" button (Users, Hosts, Guests,
 * Staff & roles and Listings pages): opens that form directly, the same form "Add new" opens. The page shows the
 * button only when the person has the permission (config/add-new.ts), so no "no permission" message is needed.
 *   form         which form to open
 *   label        the button text (the page's own words, e.g. "Add host")
 *   initialType  Add user only: the account type chosen at the start (guest, host or service provider)
 *   canAddUser   Add property only: show "Add new host" (opens Add user with Host chosen)
 *   variant      primary (default) or secondary
 */
export function AddFormButton({ form, label, initialType = "guest", canAddUser = false, variant = "primary" }: { form: AddFormKey; label: string; initialType?: AccountType; canAddUser?: boolean; variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState<AddFormKey | null>(null);
  const [userType, setUserType] = useState<AccountType>(initialType);
  const [hosts, setHosts] = useState<HostOption[]>([]);
  const [hostTotal, setHostTotal] = useState(0);
  const [roles, setRoles] = useState<{ code: string; name: string }[]>([]);
  const Icon = FORM_ICON[form];

  /** Opens the form and loads what it needs (hosts for the host picker, roles for Invite staff). */
  const start = async () => {
    setUserType(initialType);
    setOpen(form);
    if (form === "staff") {
      const r = await staffRolesAction();
      if (r.ok) setRoles(r.data);
    } else if (form === "cohost" || form === "property") {
      const r = await searchHostsAction("");
      if (r.ok) {
        setHosts(r.data.items);
        setHostTotal(r.data.total);
      }
    }
  };

  return (
    <>
      <Button size="sm" variant={variant} onClick={() => void start()} leadingIcon={<Icon className="size-4" aria-hidden="true" />}>
        {label}
      </Button>
      <AddUserForm open={open === "user"} onClose={() => setOpen(null)} initialType={userType} />
      <AddCohostForm open={open === "cohost"} onClose={() => setOpen(null)} hosts={hosts} hostTotal={hostTotal} />
      <InviteStaffForm open={open === "staff"} onClose={() => setOpen(null)} roles={roles} />
      <AddPropertyFlow
        open={open === "property"}
        onClose={() => setOpen(null)}
        hosts={hosts}
        hostTotal={hostTotal}
        canAddUser={canAddUser}
        onAddHost={() => {
          setUserType("host");
          setOpen("user");
        }}
      />
    </>
  );
}

// ───────────────────────────── shared bits ─────────────────────────────

function TextInput({ label, value, onChange, helper, type = "text", placeholder, error }: { label: string; value: string; onChange: (v: string) => void; helper?: string; type?: string; placeholder?: string; error?: string }) {
  return (
    <label className="grid gap-1 text-small font-semibold text-ink">
      {label}
      <input type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className={cn(controlClasses(!!error), "font-normal")} />
      {error ? <span className="text-caption font-normal text-danger">{error}</span> : helper ? <span className="text-caption font-normal text-ink-subtle">{helper}</span> : null}
    </label>
  );
}

function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-small text-ink">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="size-4 accent-[var(--color-primary)]" />
      {label}
    </label>
  );
}

/**
 * Host search used by "Add co-host" and "Choose host": type a name, phone or email; results come from the API
 * (a short pause after typing). Shows verified hosts with a check and the number of listings.
 */
function HostPicker({ initial, total, selected, onSelect, showDraftNote }: { initial: HostOption[]; total: number; selected: HostOption | null; onSelect: (h: HostOption) => void; showDraftNote?: boolean }) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<HostOption[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shown = items ?? initial;

  const onType = (value: string) => {
    setQ(value);
    if (timer.current) clearTimeout(timer.current);
    // search after a short pause, so each key press does not call the API
    timer.current = setTimeout(async () => {
      const r = await searchHostsAction(value);
      if (r.ok) setItems(r.data.items);
    }, 300);
  };

  return (
    <div className="grid gap-2">
      <label className="relative">
        <span className="sr-only">{t("admin.addNew.searchHost")}</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
        <input value={q} onChange={(event) => onType(event.target.value)} placeholder={t("admin.addNew.searchHost")} className={cn(controlClasses(false), "pl-9")} />
      </label>
      <p className="text-caption text-ink-subtle">{t("admin.addNew.allHosts", { n: total })}</p>
      <ul className="grid max-h-64 gap-1 overflow-y-auto" role="listbox" aria-label={t("admin.addNew.chooseHost")}>
        {shown.length ? (
          shown.map((h) => (
            <li key={h.id}>
              <button type="button" role="option" aria-selected={selected?.id === h.id} onClick={() => onSelect(h)} className={cn("flex w-full items-center gap-3 rounded-control px-3 py-2 text-left hover:bg-surface-subtle", selected?.id === h.id && "bg-surface-subtle")}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-subtle text-caption font-semibold text-ink-secondary">{h.name.slice(0, 2).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 text-small font-semibold text-ink">
                    {h.name}
                    {h.verified ? <Check className="size-3.5 text-success" aria-label={t("admin.addNew.verified")} /> : null}
                  </span>
                  <span className="block truncate text-caption text-ink-subtle">
                    {h.verified || !showDraftNote ? `${formatPhone(h.phone) || h.email || ""} · ${t("admin.addNew.listingCount", { n: h.listingsCount })}` : t("admin.addNew.draftOnly")}
                  </span>
                </span>
                {selected?.id === h.id ? <Check className="size-4 text-ink" aria-hidden="true" /> : null}
              </button>
            </li>
          ))
        ) : (
          <li className="px-3 py-4 text-small text-ink-subtle">{t("admin.addNew.noHosts")}</li>
        )}
      </ul>
    </div>
  );
}

// ───────────────────────────── Add user ─────────────────────────────

function AddUserForm({ open, onClose, initialType }: { open: boolean; onClose: () => void; initialType: AccountType }) {
  const { t } = useI18n();
  const { notify } = useToast();
  const router = useRouter();
  const [values, setValues] = useState({ displayName: "", phone: "", email: "", sendInvite: true });
  const [type, setType] = useState<AccountType | null>(null);
  const save = useAction(addUserAction);
  const accountType = type ?? initialType;
  const close = () => {
    setValues({ displayName: "", phone: "", email: "", sendInvite: true });
    setType(null);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t("admin.addNew.user.title")}
      description={t("admin.addNew.user.help")}
      footer={
        <>
          <Button variant="secondary" onClick={close}>{t("admin.aiAssist.cancel")}</Button>
          <Button
            loading={save.pending}
            onClick={async () => {
              const r = await save.run({ ...values, accountType });
              if (!r.ok) return;
              notify({ tone: "success", message: t("admin.addNew.user.done", { name: values.displayName.trim() }) });
              close();
              router.push(`/admin/users/${r.data.id}`);
            }}
          >
            {t("admin.addNew.user.submit")}
          </Button>
        </>
      }
    >
      <div className="mt-5 grid gap-4">
        <TextInput label={t("admin.addNew.user.name")} value={values.displayName} onChange={(v) => setValues((c) => ({ ...c, displayName: v }))} error={save.fieldErrors?.displayName} />
        <TextInput label={t("admin.addNew.user.mobile")} type="tel" placeholder="+880 1711-223344" value={values.phone} onChange={(v) => setValues((c) => ({ ...c, phone: v }))} helper={t("admin.addNew.user.mobileHelp")} error={save.fieldErrors?.phone} />
        <TextInput label={t("admin.addNew.user.email")} type="email" value={values.email} onChange={(v) => setValues((c) => ({ ...c, email: v }))} error={save.fieldErrors?.email} />
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-small font-semibold text-ink">{t("admin.addNew.user.type")}</legend>
          {(["guest", "host", "service_provider"] as const).map((v) => (
            <label key={v} className={cn("flex cursor-pointer items-start gap-3 rounded-tile border px-3.5 py-3", accountType === v ? "border-primary bg-primary-tint/40" : "border-border/80")}>
              <input type="radio" name="accountType" checked={accountType === v} onChange={() => setType(v)} className="mt-1 size-4 accent-[var(--color-primary)]" />
              <span>
                <span className="block text-small font-semibold text-ink">{t(`admin.addNew.user.type_${v}` as MessageKey)}</span>
                <span className="block text-caption text-ink-subtle">{t(`admin.addNew.user.type_${v}_help` as MessageKey)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <CheckRow label={t("admin.addNew.user.sendInvite")} checked={values.sendInvite} onChange={(v) => setValues((c) => ({ ...c, sendInvite: v }))} />
        {save.error ? <p role="alert" className="text-small text-danger">{save.error}</p> : null}
      </div>
    </Dialog>
  );
}

// ───────────────────────────── Add co-host ─────────────────────────────

const PERMISSION_KEYS = ["canManageCalendar", "canMessage", "canManageBookings", "canEditListing", "canViewEarnings"] as const;

function AddCohostForm({ open, onClose, hosts, hostTotal }: { open: boolean; onClose: () => void; hosts: HostOption[]; hostTotal: number }) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [host, setHost] = useState<HostOption | null>(null);
  const [listings, setListings] = useState<{ id: string; title: string }[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [identifier, setIdentifier] = useState("");
  const [perms, setPerms] = useState<CohostPermissions>({ canManageCalendar: true, canMessage: true, canManageBookings: true, canEditListing: false, canViewEarnings: false });
  const save = useAction(addCohostAction);
  const close = () => {
    setHost(null);
    setListings(null);
    setPicked([]);
    setIdentifier("");
    onClose();
  };

  /** Choosing the host loads their listings (all ticked to start with). */
  const chooseHost = async (h: HostOption) => {
    setHost(h);
    setListings(null);
    const r = await hostListingsAction(h.id);
    if (r.ok) {
      setListings(r.data.map((l) => ({ id: l.id, title: l.title || t("admin.addNew.untitled") })));
      setPicked(r.data.map((l) => l.id));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t("admin.addNew.cohost.title")}
      description={t("admin.addNew.cohost.help")}
      className="desktop:w-[min(560px,calc(100vw-48px))]"
      footer={
        <>
          <Button variant="secondary" onClick={close}>{t("admin.aiAssist.cancel")}</Button>
          <Button
            loading={save.pending}
            disabled={!host || !picked.length || !identifier.trim()}
            onClick={async () => {
              if (!host) return;
              const r = await save.run({ hostId: host.id, identifier, listingIds: picked, permissions: perms });
              if (!r.ok) return;
              notify({ tone: "success", message: t("admin.addNew.cohost.done", { name: r.data.cohostName, host: host.name }) });
              close();
            }}
          >
            {t("admin.addNew.cohost.submit")}
          </Button>
        </>
      }
    >
      <div className="mt-5 grid gap-4">
        <div className="grid gap-1">
          <span className="text-small font-semibold text-ink">{t("admin.addNew.cohost.host")}</span>
          {host ? (
            <div className="flex items-center justify-between rounded-control border border-border/80 px-3 py-2 text-small">
              <span>{host.name}</span>
              <button type="button" className="text-caption font-semibold text-primary-strong" onClick={() => { setHost(null); setListings(null); setPicked([]); }}>{t("admin.addNew.change")}</button>
            </div>
          ) : (
            <HostPicker initial={hosts} total={hostTotal} selected={null} onSelect={(h) => void chooseHost(h)} />
          )}
        </div>
        <TextInput label={t("admin.addNew.cohost.contact")} value={identifier} onChange={setIdentifier} helper={t("admin.addNew.cohost.contactHelp")} error={save.fieldErrors?.identifier} />
        {host ? (
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-small font-semibold text-ink">{t("admin.addNew.cohost.listings")}</legend>
            {listings === null ? (
              <p className="text-small text-ink-subtle">{t("admin.addNew.loading")}</p>
            ) : listings.length ? (
              listings.map((l) => <CheckRow key={l.id} label={l.title} checked={picked.includes(l.id)} onChange={(v) => setPicked((c) => (v ? [...c, l.id] : c.filter((x) => x !== l.id)))} />)
            ) : (
              <p className="text-small text-ink-subtle">{t("admin.addNew.cohost.noListings")}</p>
            )}
            {save.fieldErrors?.listingIds ? <span className="text-caption text-danger">{save.fieldErrors.listingIds}</span> : null}
          </fieldset>
        ) : null}
        <fieldset className="grid gap-2 tablet:grid-cols-2">
          <legend className="mb-1 text-small font-semibold text-ink">{t("admin.addNew.cohost.can")}</legend>
          {PERMISSION_KEYS.map((k) => (
            <CheckRow key={k} label={t(`admin.addNew.cohost.perm.${k}` as MessageKey)} checked={perms[k]} onChange={(v) => setPerms((c) => ({ ...c, [k]: v }))} />
          ))}
        </fieldset>
        <p className="flex items-start gap-2 rounded-control bg-primary-tint/50 px-3.5 py-2.5 text-small text-ink-secondary">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t("admin.addNew.cohost.payoutNote")}
        </p>
        {save.error ? <p role="alert" className="text-small text-danger">{save.error}</p> : null}
      </div>
    </Dialog>
  );
}

// ───────────────────────────── Invite staff ─────────────────────────────

function InviteStaffForm({ open, onClose, roles }: { open: boolean; onClose: () => void; roles: { code: string; name: string }[] }) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const save = useAction(inviteStaffAction);
  const roleCode = role || roles.find((r) => r.code === "support")?.code || roles[0]?.code || "";
  const close = () => {
    setEmail("");
    setRole("");
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t("admin.addNew.staff.title")}
      footer={
        <>
          <Button variant="secondary" onClick={close}>{t("admin.aiAssist.cancel")}</Button>
          <Button
            loading={save.pending}
            disabled={!email.trim() || !roleCode}
            onClick={async () => {
              const r = await save.run({ email, roleCode });
              if (!r.ok) return;
              notify({ tone: "success", message: t("admin.addNew.staff.done", { name: r.data.displayName }) });
              close();
            }}
          >
            {t("admin.addNew.staff.submit")}
          </Button>
        </>
      }
    >
      <div className="mt-5 grid gap-4">
        <TextInput label={t("admin.addNew.staff.email")} type="email" value={email} onChange={setEmail} helper={t("admin.addNew.staff.emailHelp")} error={save.fieldErrors?.email} />
        <label className="grid gap-1 text-small font-semibold text-ink">
          {t("admin.addNew.staff.role")}
          <select value={roleCode} onChange={(event) => setRole(event.target.value)} className={cn(controlClasses(false), "cursor-pointer font-normal")}>
            {roles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
          </select>
          <span className="text-caption font-normal text-ink-subtle">{t("admin.addNew.staff.roleHelp")}</span>
        </label>
        <ul className="grid gap-2 text-small text-ink-secondary">
          <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{t("admin.addNew.staff.twoStep")}</li>
          <li className="flex items-start gap-2"><Bell className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{t("admin.addNew.staff.existing")}</li>
        </ul>
        {save.error ? <p role="alert" className="text-small text-danger">{save.error}</p> : null}
      </div>
    </Dialog>
  );
}

// ───────────────────────────── Add property ─────────────────────────────

function AddPropertyFlow({ open, onClose, hosts, hostTotal, canAddUser, onAddHost }: { open: boolean; onClose: () => void; hosts: HostOption[]; hostTotal: number; canAddUser: boolean; onAddHost: () => void }) {
  const { t } = useI18n();
  const { notify } = useToast();
  const router = useRouter();
  const [host, setHost] = useState<HostOption | null>(null);
  const [step, setStep] = useState<"host" | "basics">("host");
  const [values, setValues] = useState({ kind: "home", title: "", city: "", area: "", description: "" });
  const save = useAction(addPropertyAction);
  const close = () => {
    setHost(null);
    setStep("host");
    setValues({ kind: "home", title: "", city: "", area: "", description: "" });
    onClose();
  };

  if (step === "host") {
    return (
      <Dialog
        open={open}
        onClose={close}
        title={t("admin.addNew.property.chooseHost")}
        description={t("admin.addNew.property.chooseHostHelp")}
        footer={
          <>
            {canAddUser ? <Button variant="ghost" onClick={() => { close(); onAddHost(); }}>{t("admin.addNew.property.addHost")}</Button> : null}
            <Button variant="secondary" onClick={close}>{t("admin.aiAssist.cancel")}</Button>
            <Button disabled={!host} onClick={() => setStep("basics")}>{t("admin.addNew.continue")}</Button>
          </>
        }
      >
        <div className="mt-5">
          <HostPicker initial={hosts} total={hostTotal} selected={host} onSelect={setHost} showDraftNote />
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t("admin.addNew.property.title")}
      description={t("admin.addNew.property.help", { host: host?.name ?? "" })}
      footer={
        <>
          <Button variant="secondary" onClick={() => setStep("host")}>{t("admin.addNew.back")}</Button>
          <Button
            loading={save.pending}
            onClick={async () => {
              if (!host) return;
              const r = await save.run({ hostId: host.id, ...values });
              if (!r.ok) return;
              notify({ tone: "success", message: r.data.hostVerified ? t("admin.addNew.property.done") : t("admin.addNew.property.doneDraft") });
              close();
              router.push(`/admin/listings/${r.data.id}`);
            }}
          >
            {t("admin.addNew.property.submit")}
          </Button>
        </>
      }
    >
      <div className="mt-5 grid gap-4">
        {host && !host.verified ? <p className="rounded-control bg-warning-tint px-3.5 py-2.5 text-small text-warning">{t("admin.addNew.draftOnly")}</p> : null}
        <label className="grid gap-1 text-small font-semibold text-ink">
          {t("admin.addNew.property.kind")}
          <select value={values.kind} onChange={(event) => setValues((c) => ({ ...c, kind: event.target.value }))} className={cn(controlClasses(false), "cursor-pointer font-normal")}>
            {(["home", "service", "experience"] as const).map((k) => <option key={k} value={k}>{t(`admin.addNew.property.kind_${k}` as MessageKey)}</option>)}
          </select>
        </label>
        <TextInput label={t("admin.addNew.property.name")} value={values.title} onChange={(v) => setValues((c) => ({ ...c, title: v }))} placeholder={t("admin.addNew.property.namePlaceholder")} error={save.fieldErrors?.title} />
        <div className="grid gap-4 tablet:grid-cols-2">
          <TextInput label={t("admin.addNew.property.city")} value={values.city} onChange={(v) => setValues((c) => ({ ...c, city: v }))} placeholder="Dhaka" />
          <TextInput label={t("admin.addNew.property.area")} value={values.area} onChange={(v) => setValues((c) => ({ ...c, area: v }))} placeholder="Uttara" />
        </div>
        <label className="grid gap-1 text-small font-semibold text-ink">
          {t("admin.addNew.property.description")}
          <textarea rows={4} value={values.description} onChange={(event) => setValues((c) => ({ ...c, description: event.target.value }))} className={cn(controlClasses(false), "h-auto py-2.5 font-normal")} />
        </label>
        <p className="text-caption text-ink-subtle">{t("admin.addNew.property.next")}</p>
        {save.error ? <p role="alert" className="text-small text-danger">{save.error}</p> : null}
      </div>
    </Dialog>
  );
}
