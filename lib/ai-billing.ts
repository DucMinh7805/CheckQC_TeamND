import type { AiBillingPeriod, AiPackageConfig, AiPaymentRecord } from "@/types";
import { normalizeMonthCompareKey } from "./ai-fund";

export function resolvePeriodPackage(period: AiBillingPeriod | null, packages: AiPackageConfig[], fallback: AiPackageConfig | null): AiPackageConfig | null {
  if (!period) return fallback;
  const source = packages.find((pkg) => period.packageId ? pkg.id === period.packageId : pkg.packageName === period.defaultPackage);
  return {
    id: period.packageId || source?.id || period.id,
    packageName: period.defaultPackage,
    monthlyCost: period.packageCost ?? source?.monthlyCost ?? period.defaultAmount * (period.members?.length || 0),
    owner: source?.owner || "",
    renewalDay: period.renewalDay ?? source?.renewalDay ?? "",
    endsAt: period.packageEndsAt,
    splitMode: period.splitMode || source?.splitMode || "EQUAL",
    members: period.members ?? source?.members ?? [],
    customAmounts: period.memberAmounts ?? {},
    isActive: source?.isActive ?? true,
    autoRenew: source?.autoRenew ?? true,
  };
}

export function periodHasPayments(period: AiBillingPeriod, payments: AiPaymentRecord[]) {
  const key = normalizeMonthCompareKey(period.monthLabel);
  return payments.some((payment) => normalizeMonthCompareKey(payment.month_label) === key);
}

export function upsertAiPackage(packages: AiPackageConfig[], config: AiPackageConfig) {
  if (packages.some((pkg) => pkg.id !== config.id && pkg.packageName.trim().toLocaleLowerCase("vi") === config.packageName.trim().toLocaleLowerCase("vi"))) {
    throw new Error("Tên gói đã tồn tại. Hãy dùng tên khác để dễ phân biệt.");
  }
  return packages.some((pkg) => pkg.id === config.id)
    ? packages.map((pkg) => pkg.id === config.id ? config : pkg)
    : [...packages, config];
}

export function validatePeriodSave(period: AiBillingPeriod, periods: AiBillingPeriod[], payments: AiPaymentRecord[]) {
  if (periods.some((other) => other.id !== period.id && normalizeMonthCompareKey(other.monthLabel) === normalizeMonthCompareKey(period.monthLabel))) {
    throw new Error("Tên đợt thu đã tồn tại. Hãy thêm tên gói vào tên đợt để tránh ghép nhầm thanh toán.");
  }
  const previous = periods.find((other) => other.id === period.id);
  if (previous && periodHasPayments(previous, payments)) {
    if (previous.monthLabel !== period.monthLabel || previous.defaultPackage !== period.defaultPackage || previous.packageId !== period.packageId) {
      throw new Error("Đợt đã có giao dịch, cần giữ tên đợt và gói để bảo toàn liên kết thanh toán.");
    }
  }
}
