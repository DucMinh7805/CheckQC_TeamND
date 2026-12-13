import type {
  AiBankSettings,
  AiBillingPeriod,
  AiPackageConfig,
  AiPaymentRecord,
  AiPaymentStatus,
  User,
} from "@/types";

export const DEFAULT_AI_BANK_SETTINGS: AiBankSettings = {
  bankCode: "MB",
  bankName: "Ngân hàng TMCP Quân đội (MB Bank)",
  accountNumber: "000700820005",
  accountName: "",
  defaultAmount: 0,
  portalUrl: "",
};

export const AI_DRIVE_FOLDER_URL =
  "https://drive.google.com/drive/folders/1Coq1xQV7bXzKNsm0V0zlVxf-STMF0ShV?usp=sharing";

export function removeVietnameseTones(str: string): string {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim();
}

export function normalizeMonthCompareKey(monthLabel: string): string {
  let clean = String(monthLabel || "").trim().toLowerCase();
  clean = clean.replace(/^tháng\s*/i, "").replace(/^thang\s*/i, "").replace(/^t(?=\d)/i, "");
  clean = clean.replace(/-/g, "/").replace(/\s+/g, "");
  const m = clean.match(/^0*(\d{1,2})\/(\d{4})$/);
  if (m) return `${Number(m[1])}/${m[2]}`;
  return clean;
}

export function formatTransferMonth(monthLabel: string): string {
  const clean = String(monthLabel || "").trim();
  if (!clean) return "";
  if (/^t\d+/i.test(clean)) return clean.replace(/^t/i, "T");
  if (/^tháng\s*/i.test(clean)) return "T" + clean.replace(/^tháng\s*/i, "");
  return "T" + clean;
}

/**
 * Cấu trúc: "<Tên> - Tien AI T<Tháng>"
 * VD: monthLabel = "12/2026", memberName = "Như" => "Nhu - Tien AI T12/2026"
 */
export function buildTransferContent(memberName: string, monthLabel: string): string {
  const cleanName = removeVietnameseTones(memberName || "ThanhVien").replace(/\s+/g, " ");
  const transferMonth = formatTransferMonth(monthLabel || "");
  return `${cleanName} - Tien AI ${transferMonth}`.trim();
}

export function buildVietQrUrl(params: {
  bankCode?: string;
  accountNumber?: string;
  accountName?: string;
  amount: number;
  addInfo: string;
}): string {
  const bank = encodeURIComponent(params.bankCode || DEFAULT_AI_BANK_SETTINGS.bankCode);
  const stk = encodeURIComponent(params.accountNumber || DEFAULT_AI_BANK_SETTINGS.accountNumber);
  const amount = Math.max(0, Math.round(Number(params.amount) || 0));
  const addInfo = encodeURIComponent(params.addInfo || "");
  const accountName = params.accountName ? `&accountName=${encodeURIComponent(params.accountName)}` : "";
  return `https://img.vietqr.io/image/${bank}-${stk}-compact2.png?amount=${amount}&addInfo=${addInfo}${accountName}`;
}

export function formatVnd(amount: number | string | undefined): string {
  const num = Number(amount) || 0;
  return num.toLocaleString("vi-VN") + " đ";
}

export function computeEqualShare(monthlyCost: number, memberCount: number): number {
  const cost = Math.max(0, Number(monthlyCost) || 0);
  if (memberCount <= 0 || cost <= 0) return 0;
  return Math.round(cost / memberCount);
}

export function resolvePackageMemberAmounts(pkg: AiPackageConfig | null | undefined): Record<string, number> {
  if (!pkg || !Array.isArray(pkg.members) || pkg.members.length === 0) return {};
  const result: Record<string, number> = {};
  const equalAmt = computeEqualShare(pkg.monthlyCost, pkg.members.length);
  pkg.members.forEach((name) => {
    const clean = String(name || "").trim();
    if (!clean) return;
    if (pkg.splitMode === "CUSTOM") {
      const customVal = pkg.customAmounts?.[clean] ?? pkg.customAmounts?.[clean.toLowerCase()];
      result[clean] = customVal !== undefined ? Math.max(0, Number(customVal) || 0) : equalAmt;
    } else {
      result[clean] = equalAmt;
    }
  });
  return result;
}

export function formatDueDateVi(dateStr?: string): string {
  const clean = String(dateStr || "").trim();
  if (!clean) return "";
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return clean;
}

export function formatRoleLabel(role?: string): string {
  const up = String(role || "").trim().toUpperCase();
  if (up === "ADMIN") return "Admin";
  if (up === "QC") return "QC";
  return "Nội dung";
}

export function extractDriveFileId(url?: string, fallbackId?: string): string {
  if (fallbackId && fallbackId.trim()) return fallbackId.trim();
  const raw = String(url || "").trim();
  if (!raw) return "";
  const matchD = raw.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (matchD && matchD[1]) return matchD[1];
  const matchId = raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchId && matchId[1]) return matchId[1];
  return "";
}

export function getDrivePreviewImageUrl(url?: string, fileId?: string): string {
  const id = extractDriveFileId(url, fileId);
  if (!id) return "";
  return `https://lh3.googleusercontent.com/d/${id}=w1200`;
}

export function getDriveFallbackThumbnailUrl(url?: string, fileId?: string): string {
  const id = extractDriveFileId(url, fileId);
  if (!id) return "";
  return `https://drive.google.com/thumbnail?id=${id}&sz=w1200`;
}

export async function compressImageToBase64(
  file: File,
  maxWidth = 1280,
  quality = 0.82
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không thể đọc file ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File không phải định dạng ảnh hợp lệ."));
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Trình duyệt không hỗ trợ xử lý ảnh."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = "image/jpeg";
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const base64 = dataUrl.split(",")[1] || "";
        resolve({ base64, mimeType, previewUrl: dataUrl });
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export interface ResolvedMemberPaymentRow {
  memberName: string;
  memberEmail: string;
  role: string;
  packageName: string;
  amount: number;
  status: AiPaymentStatus;
  payment?: AiPaymentRecord;
}

/**
 * Ghép danh sách thành viên cần đóng trong một đợt thu với bản ghi đã nộp ở tab Quy_AI
 */
export function resolvePeriodMemberRows(
  period: AiBillingPeriod | null,
  users: User[],
  payments: AiPaymentRecord[]
): ResolvedMemberPaymentRow[] {
  if (!period) return [];

  const norm = (s: string) => String(s || "").trim().toLowerCase();
  const periodMonthNorm = normalizeMonthCompareKey(period.monthLabel);

  const periodPayments = payments.filter(
    (p) => normalizeMonthCompareKey(p.month_label) === periodMonthNorm
  );

  // Tập tên thành viên: ưu tiên period.members, nếu trống thì lấy các user có ai_required = true
  const baseNames =
    Array.isArray(period.members) && period.members.length > 0
      ? period.members
      : users.filter((u) => u.ai_required).map((u) => u.name);

  // Gộp thêm các tên có giao dịch trong đợt này (tránh sót nếu có người tự nộp hoặc thêm ngoài)
  const seen = new Set<string>();
  const orderedNames: string[] = [];

  [...baseNames, ...periodPayments.map((p) => p.member_name)].forEach((name) => {
    const clean = String(name || "").trim();
    const key = norm(clean);
    if (clean && !seen.has(key)) {
      seen.add(key);
      orderedNames.push(clean);
    }
  });

  return orderedNames.map((name) => {
    const key = norm(name);
    const userObj = users.find((u) => norm(u.name) === key);
    const payment = periodPayments.find((p) => norm(p.member_name) === key);

    let status: AiPaymentStatus = "UNPAID";
    if (payment) {
      const rawSt = String(payment.status || "").toUpperCase();
      if (rawSt === "PAID" || rawSt === "PENDING" || rawSt === "REJECTED") {
        status = rawSt as AiPaymentStatus;
      }
    }

    const displayName = userObj?.name || name;
    const periodMapAmount = (() => {
      if (!period.memberAmounts) return undefined;
      if (period.memberAmounts[displayName] !== undefined) return Number(period.memberAmounts[displayName]);
      if (period.memberAmounts[name] !== undefined) return Number(period.memberAmounts[name]);
      const matchedKey = Object.keys(period.memberAmounts).find((k) => norm(k) === key);
      return matchedKey ? Number(period.memberAmounts[matchedKey]) : undefined;
    })();

    const resolvedAmount =
      payment && Number(payment.amount) > 0
        ? Number(payment.amount)
        : periodMapAmount !== undefined
        ? periodMapAmount
        : Number(period.defaultAmount) || 0;

    return {
      memberName: displayName,
      memberEmail: payment?.member_email || userObj?.email || "",
      role: userObj?.role || "WORKER",
      packageName: payment?.package_name || userObj?.ai_package || period.defaultPackage || "Gemini Pro",
      amount: resolvedAmount,
      status,
      payment,
    };
  });
}
