"use client";

import { Pencil, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { avatarDataUrl, FileUpload, type UploadedFile } from "@/components/admin/file-upload";
import { CheckboxField, RadioCards, SelectField, TextareaField } from "@/components/admin/form-controls";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useT } from "@/lib/i18n/client";
import type { AdminUser } from "@/types/admin";
import { createUserAction, updateUserAction } from "../actions";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9]{10,15}$/;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

type Values = { name: string; email: string; phone: string; city: string; address: string; status: "invited" | "active"; verification: "unverified" | "pending" | "verified"; adminNotes: string; referralCode: string };

/**
 * Creates a host or guest account. Nobody types a password here: the person
 * gets an email to set their own, so no plaintext password ever exists.
 */
export function CreateUserForm({ role }: { role: "host" | "guest" }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const isHost = role === "host";
  const listHref = isHost ? "/admin/hosts" : "/admin/guests";
  const [values, setValues] = useState<Values>({ name: "", email: "", phone: "", city: "", address: "", status: "invited", verification: "unverified", adminNotes: "", referralCode: "" });
  const [photo, setPhoto] = useState<UploadedFile | null>(null);
  const [addListing, setAddListing] = useState(false);
  const [local, setLocal] = useState<Partial<Record<keyof Values | "photo", string>>>({});
  const [confirming, setConfirming] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const { run, pending, error, fieldErrors } = useAction(createUserAction);
  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setLocal((current) => ({ ...current, [key]: undefined }));
  };
  const focusFirstError = () => window.requestAnimationFrame(() => document.querySelector<HTMLElement>("form [aria-invalid='true']")?.focus());
  const errorOf = (key: keyof Values | "photo") => local[key] ?? fieldErrors[key === "photo" ? "avatarUrl" : key];

  const check = () => {
    const found: Partial<Record<keyof Values, string>> = {};
    const phone = values.phone.replace(/[\s()-]/g, "");
    if (values.name.trim().length < 2) found.name = t("admin.validation.required");
    if (!values.email.trim()) found.email = t("admin.validation.required");
    else if (!EMAIL.test(values.email.trim())) found.email = t("admin.validation.email");
    if (!phone && !isHost) found.phone = t("admin.validation.required");
    else if (phone && !PHONE.test(phone)) found.phone = t("admin.validation.phone");
    if (!values.city.trim()) found.city = t("admin.validation.required");
    if (values.referralCode && !/^[A-Za-z0-9]{4,16}$/.test(values.referralCode)) found.referralCode = t("admin.validation.referralCode");
    setLocal(found);
    return Object.keys(found).length === 0;
  };

  const submit = async () => {
    setPreparing(true);
    let avatarUrl = "";
    try {
      if (photo) avatarUrl = await avatarDataUrl(photo.file);
    } catch {
      setLocal((current) => ({ ...current, photo: t("admin.validation.image") }));
      setPreparing(false);
      setConfirming(false);
      return;
    }
    setPreparing(false);
    const outcome = await run({ ...values, role, avatarUrl, ...(isHost ? {} : { verification: undefined }) });
    setConfirming(false);
    if (!outcome.ok) {
      focusFirstError();
      return;
    }
    notify({ tone: "success", message: t(isHost ? "admin.users.hostCreated" : "admin.users.guestCreated", { name: values.name, email: values.email }) });
    if (outcome.data.referralProblem) notify({ tone: "error", message: t("admin.referral.notApplied", { problem: outcome.data.referralProblem }) });
    router.push(isHost && addListing && values.status === "active" ? `/admin/listings/new?host=${outcome.data.id}` : `/admin/users/${outcome.data.id}`);
  };

  return (
    <form
      noValidate
      className="grid max-w-3xl gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (check()) setConfirming(true);
        else focusFirstError();
      }}
    >
      <section className="grid gap-5 rounded-card border border-border/80 bg-surface shadow-card p-5 desktop:p-6">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">{t("admin.users.sectionProfile")}</h2>
          <p className="mt-0.5 text-small text-ink-subtle">{t(isHost ? "admin.users.sectionProfileHost" : "admin.users.sectionProfileGuest")}</p>
        </div>
        <FileUpload label={t("admin.users.photo")} accept={PHOTO_TYPES} maxBytes={5 * 1024 * 1024} value={photo} onChange={(value) => { setPhoto(value); setLocal((current) => ({ ...current, photo: undefined })); }} error={errorOf("photo")} round />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t("admin.users.fullName")} value={values.name} onChange={(event) => set("name", event.target.value)} error={errorOf("name")} autoComplete="off" placeholder={t("admin.users.namePlaceholder")} maxLength={80} />
          <Input label={t("admin.users.email")} type="email" value={values.email} onChange={(event) => set("email", event.target.value)} error={errorOf("email")} autoComplete="off" placeholder="name@example.com" maxLength={120} />
          <Input label={isHost ? t("admin.users.phoneOptional") : t("admin.users.phone")} type="tel" inputMode="tel" value={values.phone} onChange={(event) => set("phone", event.target.value)} error={errorOf("phone")} placeholder="01712345678" maxLength={20} />
          <Input label={t("admin.users.city")} value={values.city} onChange={(event) => set("city", event.target.value)} error={errorOf("city")} placeholder={t("admin.users.cityPlaceholder")} maxLength={60} />
          <Input label={t("admin.users.addressOptional")} className="sm:col-span-2" value={values.address} onChange={(event) => set("address", event.target.value)} error={errorOf("address")} placeholder={t("admin.users.addressPlaceholder")} maxLength={160} />
        </div>
      </section>

      <section className="grid gap-5 rounded-card border border-border/80 bg-surface shadow-card p-5 desktop:p-6">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">{t("admin.users.sectionAccount")}</h2>
          <p className="mt-0.5 text-small text-ink-subtle">{t("admin.users.sectionAccountHelp")}</p>
        </div>
        <RadioCards
          legend={t("admin.users.accountStatus")}
          name="status"
          value={values.status}
          onChange={(value) => set("status", value)}
          options={[
            { value: "invited", label: t("admin.status.invited"), description: t("admin.users.statusInvitedHelp") },
            { value: "active", label: t("admin.status.active"), description: t("admin.users.statusActiveHelp") },
          ]}
        />
        {isHost ? (
          <SelectField
            label={t("admin.users.verification")}
            value={values.verification}
            onChange={(event) => set("verification", event.target.value === "verified" ? "verified" : event.target.value === "pending" ? "pending" : "unverified")}
            helper={t("admin.users.verificationCreateHelp")}
            options={(["unverified", "pending", "verified"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))}
          />
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t("admin.referral.codeField")} value={values.referralCode} onChange={(event) => set("referralCode", event.target.value)} error={errorOf("referralCode")} helper={t("admin.referral.codeFieldHelp")} maxLength={16} />
        </div>
        <TextareaField ai="setting" label={t("admin.users.adminNotes")} helper={t("admin.users.adminNotesHelp")} value={values.adminNotes} onChange={(event) => set("adminNotes", event.target.value)} maxLength={1000} rows={3} placeholder={t("admin.users.adminNotesPlaceholder")} />
        {isHost && values.status === "active" ? <CheckboxField label={t("admin.users.addListingNext")} description={t("admin.users.addListingNextHelp")} checked={addListing} onChange={setAddListing} /> : null}
        <p className="rounded-tile bg-teal-tint px-4 py-3 text-small text-teal-strong">{t("admin.users.inviteNotice")}</p>
      </section>

      {error ? <p role="alert" className="rounded-tile bg-danger-tint px-4 py-3 text-small text-danger">{error}</p> : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <ButtonLink href={listHref} variant="secondary">{t("admin.actions.cancel")}</ButtonLink>
        <Button type="submit" leadingIcon={<UserPlus className="size-4" aria-hidden="true" />}>{t(isHost ? "admin.users.createHost" : "admin.users.createGuest")}</Button>
      </div>

      <Dialog
        open={confirming}
        onClose={() => !pending && !preparing && setConfirming(false)}
        title={t(isHost ? "admin.users.confirmCreateHost" : "admin.users.confirmCreateGuest")}
        description={t("admin.users.confirmCreateBody", { name: values.name, email: values.email })}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={pending || preparing}>{t("admin.actions.cancel")}</Button>
            <Button onClick={submit} loading={pending || preparing}>{t("admin.users.createAndInvite")}</Button>
          </>
        }
      >
        <dl className="mt-4 grid gap-2 rounded-tile bg-surface-subtle p-4 text-small">
          <div className="flex justify-between gap-3"><dt className="text-ink-subtle">{t("admin.users.accountStatus")}</dt><dd className="font-semibold text-ink">{t(`admin.status.${values.status}`)}</dd></div>
          {isHost ? <div className="flex justify-between gap-3"><dt className="text-ink-subtle">{t("admin.users.verification")}</dt><dd className="font-semibold text-ink">{t(`admin.status.${values.verification}`)}</dd></div> : null}
          <div className="flex justify-between gap-3"><dt className="text-ink-subtle">{t("admin.users.phone")}</dt><dd className="font-semibold text-ink">{values.phone || "—"}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-ink-subtle">{t("admin.users.photo")}</dt><dd className="font-semibold text-ink">{photo ? photo.file.name : "—"}</dd></div>
        </dl>
        <p className="mt-3 text-caption text-ink-subtle">{t("admin.users.auditNotice")}</p>
      </Dialog>
    </form>
  );
}

export function EditUserButton({ user, defaultOpen = false }: { user: Pick<AdminUser, "id" | "name" | "phone" | "city" | "address">; defaultOpen?: boolean }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(defaultOpen);
  const [values, setValues] = useState({ name: user.name, phone: user.phone ?? "", city: user.city, address: user.address ?? "" });
  const { run, pending, error, fieldErrors } = useAction(updateUserAction);
  const set = (key: keyof typeof values) => (event: React.ChangeEvent<HTMLInputElement>) => setValues((current) => ({ ...current, [key]: event.target.value }));
  return (
    <>
      <Button variant="secondary" size="sm" leadingIcon={<Pencil className="size-4" aria-hidden="true" />} onClick={() => setOpen(true)}>
        {t("admin.users.editProfile")}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("admin.users.editProfile")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>{t("admin.actions.cancel")}</Button>
            <Button
              loading={pending}
              onClick={async () => {
                const outcome = await run(user.id, values);
                if (outcome.ok) {
                  setOpen(false);
                  notify({ tone: "success", message: t("admin.actions.saved") });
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
          <Input label={t("admin.users.fullName")} value={values.name} onChange={set("name")} error={fieldErrors.name} maxLength={80} />
          <Input label={t("admin.users.phone")} type="tel" value={values.phone} onChange={set("phone")} error={fieldErrors.phone} maxLength={20} />
          <Input label={t("admin.users.city")} value={values.city} onChange={set("city")} error={fieldErrors.city} maxLength={60} />
          <Input label={t("admin.users.addressOptional")} value={values.address} onChange={set("address")} error={fieldErrors.address} maxLength={160} />
          <p className="text-caption text-ink-subtle">{t("admin.users.emailChangeNote")}</p>
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}
