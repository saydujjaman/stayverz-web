"use server";

import { serverEnv } from "@/config/env";
import { adminOpsApi } from "@/lib/api/admin";
import { ApiError, isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";

/* Referral programme: decisions, manual adjustments and (mock only) a sign-up simulator. */

const ID = /^[a-z0-9_.:-]{1,80}$/i;

async function run<T>(reason: string, work: (ctx: ReturnType<typeof contextFor>) => Promise<T>): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  if (typeof reason !== "string" || reason.trim().length < 5) return { ok: false, message: t("admin.validation.reasonRequired") };
  try {
    const staff = await requirePermission("referrals.manage");
    return { ok: true, data: await work(contextFor(staff, reason)) };
  } catch (error) {
    return { ok: false, message: isApiError(error) && error.status !== 500 && error.message ? error.message : userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

export async function decideReferralAction(id: string, status: "approved" | "rejected" | "withdrawn", reason: string): Promise<ActionResult<null>> {
  if (!ID.test(id) || !["approved", "rejected", "withdrawn"].includes(status)) return { ok: false, message: "Bad request" };
  return run(reason, async (ctx) => {
    await adminOpsApi().referrals.decide(id, status, ctx);
    return null;
  });
}

export async function adjustReferralAction(id: string, values: Record<string, string>, reason: string): Promise<ActionResult<null>> {
  const amount = Number(values.amount);
  if (!ID.test(id) || !Number.isInteger(amount) || amount === 0) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.fixFields"), fieldErrors: { amount: t("admin.referral.amountInvalid") } };
  }
  return run(reason, async (ctx) => {
    await adminOpsApi().referrals.adjust(id, amount, ctx);
    return null;
  });
}

/**
 * Mock mode only: stands in for the public sign-up form. Creates an active
 * guest and attributes the code exactly as registration would.
 */
export async function simulateSignupAction(values: Record<string, string>, reason: string): Promise<ActionResult<{ id: string }>> {
  const { t } = await getRequestI18n();
  if (serverEnv.dataSource !== "mock") return { ok: false, message: t("admin.validation.badRequest") };
  const name = (values.name ?? "").trim().slice(0, 80);
  const email = (values.email ?? "").trim().toLowerCase().slice(0, 120);
  const code = (values.code ?? "").trim().toUpperCase();
  const phone = (values.phone ?? "").trim().slice(0, 20);
  const signals = (values.signals ?? "").split(",");
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[A-Z0-9]{4,16}$/.test(code)) return { ok: false, message: t("admin.validation.fixFields") };
  return run(reason, async (ctx) => {
    const codes = await adminOpsApi().referrals.codes({ q: code, page: 1, pageSize: 5 });
    const owner = codes.items.find((item) => item.code === code);
    if (!owner) throw new ApiError("validation", "That referral code does not exist.", 422, { code: "That referral code does not exist." });
    const { mockRegisterGuest } = await import("@/services/mock/admin");
    const user = mockRegisterGuest({ name, email, phone }, ctx);
    await adminOpsApi().referrals.attribute(user.id, code, { phone: phone || null, device: signals.includes("same_device") ? `device:${owner.userId}` : null, payment: signals.includes("same_payment") ? `payment:${owner.userId}` : null }, ctx);
    return { id: user.id };
  });
}
