import { Capacitor } from "@capacitor/core";
import type { StringKey } from "./i18n";
import type { PlanAccount, PlanId } from "./types";

/**
 * Worker plans (9000). Prices and call allowances live in the database
 * (plan_prices); this is only how the app names and describes them.
 */
export const PLAN_ORDER: PlanId[] = ["free", "standard", "premium"];

export const PLAN_NAME: Record<PlanId, StringKey> = {
  free: "planFree",
  standard: "planStandard",
  premium: "planPremium",
};

/** What each plan comes with, row by row (the December 2026 plan table). */
export const PLAN_FEATURES: { key: StringKey; plans: PlanId[] }[] = [
  { key: "planFeatureListing", plans: ["free", "standard", "premium"] },
  { key: "planFeatureBadge", plans: ["standard", "premium"] },
  { key: "planFeaturePriority", plans: ["premium"] },
  { key: "planFeatureFeatured", plans: ["premium"] },
];

/**
 * Paying for a plan is offered on the website only. Google Play billing
 * isn't open to developers in Nepal, and Play's rules bar sending app
 * users to other ways of paying, so the Android app shows your plan and
 * calls but no prices, QR or pay buttons.
 */
export const CAN_BUY_PLANS = !Capacitor.isNativePlatform();

/** Calls left this plan year; null = unlimited. */
export function callsLeft(account: Pick<PlanAccount, "calls_limit" | "calls_used">): number | null {
  if (account.calls_limit == null) return null;
  return Math.max(0, account.calls_limit - account.calls_used);
}
