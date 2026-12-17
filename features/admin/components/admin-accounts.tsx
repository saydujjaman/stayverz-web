"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckboxField, SelectField, TextareaField } from "@/components/admin/form-controls";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { effectivePermissions, PERMISSION_ACTION, PERMISSION_GROUPS, SENSITIVE_PERMISSIONS, SUPER_ADMIN_ONLY, type AdminPermission, type PermissionAction } from "@/config/admin-permissions";
import { useAction } from "@/hooks/use-action";
import { useI18n, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { AdminRoleTemplate, PermissionOverrides } from "@/types/admin";
import { inviteAdminAction, saveRoleTemplateAction, setAdminAccessAction } from "../actions";

const ACTION_TONE: Record<PermissionAction, string> = {
  view: "bg-surface-subtle text-ink-secondary",
  create: "bg-teal-tint text-teal-strong",
  edit: "bg-teal-tint text-teal-strong",
  delete: "bg-danger-tint text-danger",
  approve: "bg-primary-tint text-primary-strong",
  export: "bg-warning-tint text-warning",
  sensitive: "bg-danger-tint text-danger",
};

/** Template name in the current language. */
export function useTemplateName(): (template: Pick<AdminRoleTemplate, "name" | "nameBn">) => string {
  const { language } = useI18n();
  return (template) => (language.code === "bn" && template.nameBn ? template.nameBn : template.name);
}

/** Checkbox grid. `base` marks what a template gives, so overrides can be shown apart. */
function PermissionGrid({ value, base, onToggle }: { value: readonly AdminPermission[]; base: readonly AdminPermission[] | null; onToggle: (permission: AdminPermission, on: boolean) => void }) {
  const t = useT();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {PERMISSION_GROUPS.map((group) => {
        const grantable = group.permissions.filter((permission) => !SUPER_ADMIN_ONLY.includes(permission));
        if (grantable.length === 0) return null;
        return (
          <fieldset key={group.id} className="grid content-start gap-2">
            <legend className="mb-1 text-small font-semibold text-ink">{t(`admin.permissionGroup.${group.id}`)}</legend>
            {grantable.map((permission) => {
              const on = value.includes(permission);
              const fromTemplate = base?.includes(permission) ?? false;
              const override = base ? (on && !fromTemplate ? "added" : !on && fromTemplate ? "removed" : null) : null;
              return (
                <div key={permission} className="flex items-start justify-between gap-2">
                  <CheckboxField
                    label={t(`admin.permission.${permission}`)}
                    description={SENSITIVE_PERMISSIONS.includes(permission) ? t("admin.admins.sensitivePermission") : undefined}
                    checked={on}
                    onChange={(next) => onToggle(permission, next)}
                  />
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cn("rounded-[5px] px-1.5 py-0.5 text-caption font-medium", ACTION_TONE[PERMISSION_ACTION[permission]])}>{t(`admin.permissionAction.${PERMISSION_ACTION[permission]}`)}</span>
                    {override ? <span className={cn("rounded-[5px] px-1.5 py-0.5 text-caption font-semibold", override === "added" ? "bg-success-tint text-success" : "bg-danger-tint text-danger")}>{t(`admin.roleTemplate.${override}`)}</span> : null}
                  </span>
                </div>
              );
            })}
          </fieldset>
        );
      })}
    </div>
  );
}

interface Access {
  templateId: string | null;
  overrides: PermissionOverrides;
}

function permissionsOf(access: Access, templates: readonly AdminRoleTemplate[]): AdminPermission[] {
  const template = templates.find((item) => item.id === access.templateId);
  return effectivePermissions(template?.permissions ?? [], access.overrides);
}

/** Template picker + permission grid. Template permissions and individual overrides are kept apart. */
function AccessPicker({ value, onChange, templates }: { value: Access; onChange: (next: Access) => void; templates: readonly AdminRoleTemplate[] }) {
  const t = useT();
  const templateName = useTemplateName();
  const template = templates.find((item) => item.id === value.templateId) ?? null;
  const effective = permissionsOf(value, templates);
  const toggle = (permission: AdminPermission, on: boolean) => {
    if (!template) {
      const granted = on ? [...value.overrides.granted, permission] : value.overrides.granted.filter((item) => item !== permission);
      onChange({ templateId: null, overrides: { granted, revoked: [] } });
      return;
    }
    const inTemplate = template.permissions.includes(permission);
    const granted = value.overrides.granted.filter((item) => item !== permission);
    const revoked = value.overrides.revoked.filter((item) => item !== permission);
    if (on && !inTemplate) granted.push(permission);
    if (!on && inTemplate) revoked.push(permission);
    onChange({ templateId: template.id, overrides: { granted, revoked } });
  };
  const choices = templates.filter((item) => !item.superAdmin && (item.active || item.id === value.templateId));
  const overrideCount = template ? value.overrides.granted.length + value.overrides.revoked.length : 0;
  return (
    <div className="grid gap-4">
      <SelectField
        label={t("admin.roleTemplate.label")}
        value={value.templateId ?? ""}
        onChange={(event) => {
          const next = event.target.value || null;
          // Switching to Custom keeps the current effective list; picking a template starts clean.
          onChange(next ? { templateId: next, overrides: { granted: [], revoked: [] } } : { templateId: null, overrides: { granted: effective, revoked: [] } });
        }}
        options={[{ value: "", label: t("admin.roleTemplate.custom") }, ...choices.map((item) => ({ value: item.id, label: item.active ? templateName(item) : `${templateName(item)} (${t("admin.status.inactive")})` }))]}
        helper={t("admin.roleTemplate.help")}
      />
      <p className="rounded-control bg-surface-subtle px-3 py-2 text-small text-ink-secondary">
        {t("admin.roleTemplate.effective", { count: effective.length })}
        {template ? ` · ${t("admin.roleTemplate.overrideCount", { count: overrideCount })}` : null}
      </p>
      <PermissionGrid value={effective} base={template?.permissions ?? null} onToggle={toggle} />
    </div>
  );
}

/**
 * Creates a staff account with exactly chosen access (a role template plus single permissions). Web Sprint 18:
 * `label` and `variant` let the redesigned Staff & roles page show it as the secondary "Custom access" button
 * next to "Invite staff" (which adds an existing member with a role).
 */
export function InviteAdminButton({ templates, label, variant = "primary" }: { templates: AdminRoleTemplate[]; label?: string; variant?: "primary" | "secondary" }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [access, setAccess] = useState<Access>({ templateId: "tpl_general_admin", overrides: { granted: [], revoked: [] } });
  const [reason, setReason] = useState("");
  const { run, pending, error, fieldErrors, reset } = useAction(inviteAdminAction);
  const close = () => {
    setOpen(false);
    reset();
  };
  return (
    <>
      <Button variant={variant} size={variant === "secondary" ? "sm" : undefined} onClick={() => setOpen(true)}>{label ?? t("admin.admins.invite")}</Button>
      <Dialog
        open={open}
        onClose={close}
        title={t("admin.admins.inviteTitle")}
        description={t("admin.admins.inviteHelp")}
        footer={
          <>
            <Button variant="ghost" onClick={close}>{t("admin.actions.cancel")}</Button>
            <Button
              loading={pending}
              disabled={reason.trim().length < 5}
              onClick={async () => {
                const outcome = await run({ name, email, permissions: permissionsOf(access, templates), templateId: access.templateId }, reason);
                if (outcome.ok) {
                  close();
                  setName("");
                  setEmail("");
                  setReason("");
                  notify({ tone: "success", message: t("admin.admins.invited", { email }) });
                  router.refresh();
                }
              }}
            >
              {t("admin.admins.sendInvite")}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t("admin.users.name")} value={name} onChange={(event) => setName(event.target.value)} error={fieldErrors.name} maxLength={120} />
            <Input label={t("admin.users.email")} type="email" value={email} onChange={(event) => setEmail(event.target.value)} error={fieldErrors.email} maxLength={160} />
          </div>
          <AccessPicker value={access} onChange={setAccess} templates={templates} />
          <Input label={t("admin.actions.reasonRequired")} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} />
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}

export function EditPermissionsButton({ id, name, templateId, overrides, templates }: { id: string; name: string; templateId: string | null; overrides: PermissionOverrides; templates: AdminRoleTemplate[] }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [access, setAccess] = useState<Access>({ templateId, overrides });
  const [reason, setReason] = useState("");
  const { run, pending, error, reset } = useAction(setAdminAccessAction);
  const close = () => {
    setOpen(false);
    reset();
  };
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>{t("admin.admins.editPermissions")}</Button>
      <Dialog
        open={open}
        onClose={close}
        title={t("admin.admins.permissionsFor", { name })}
        footer={
          <>
            <Button variant="ghost" onClick={close}>{t("admin.actions.cancel")}</Button>
            <Button
              loading={pending}
              disabled={reason.trim().length < 5}
              onClick={async () => {
                const outcome = await run(id, access, reason);
                if (outcome.ok) {
                  close();
                  setReason("");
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
        <div className="grid gap-4">
          <AccessPicker value={access} onChange={setAccess} templates={templates} />
          <Input label={t("admin.actions.reasonRequired")} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} />
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}

/** Create or edit a role template (Super Admin). */
export function TemplateEditorButton({ template }: { template: AdminRoleTemplate | null }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(template?.name ?? "");
  const [nameBn, setNameBn] = useState(template?.nameBn ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [permissions, setPermissions] = useState<AdminPermission[]>(template?.permissions ?? []);
  const [reason, setReason] = useState("");
  const { run, pending, error, fieldErrors, reset } = useAction(saveRoleTemplateAction);
  const close = () => {
    setOpen(false);
    reset();
  };
  return (
    <>
      <Button size="sm" variant={template ? "secondary" : "primary"} onClick={() => setOpen(true)}>{template ? t("admin.actions.edit") : t("admin.roleTemplate.new")}</Button>
      <Dialog
        open={open}
        onClose={close}
        title={template ? t("admin.roleTemplate.editTitle", { name: template.name }) : t("admin.roleTemplate.new")}
        description={template ? t("admin.roleTemplate.editHelp") : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={close}>{t("admin.actions.cancel")}</Button>
            <Button
              loading={pending}
              disabled={reason.trim().length < 5 || !name.trim() || permissions.length === 0}
              onClick={async () => {
                const outcome = await run(template?.id ?? null, { name, nameBn, description, permissions }, reason);
                if (outcome.ok) {
                  close();
                  setReason("");
                  notify({ tone: "success", message: t("admin.roleTemplate.saved") });
                  router.refresh();
                }
              }}
            >
              {t("admin.actions.save")}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t("admin.roleTemplate.name")} value={name} onChange={(event) => setName(event.target.value)} error={fieldErrors.name} maxLength={60} />
            <Input label={t("admin.roleTemplate.nameBn")} value={nameBn} onChange={(event) => setNameBn(event.target.value)} maxLength={60} />
          </div>
          <TextareaField ai="setting" label={t("admin.roleTemplate.description")} value={description} onChange={(event) => setDescription(event.target.value)} rows={2} maxLength={240} />
          <PermissionGrid value={permissions} base={null} onToggle={(permission, on) => setPermissions(on ? [...permissions, permission] : permissions.filter((item) => item !== permission))} />
          <Input label={t("admin.actions.reasonRequired")} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} />
          {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
        </div>
      </Dialog>
    </>
  );
}
