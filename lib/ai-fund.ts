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

export const VIETQR_BANK_PRESETS = [
  { code: "MB", bin: "970422", name: "Ngân hàng TMCP Quân đội (MB Bank)", shortName: "MB Bank" },
  { code: "VCB", bin: "970436", name: "Ngân hàng TMCP Ngoại thương (Vietcombank)", shortName: "Vietcombank" },
  { code: "TCB", bin: "970407", name: "Ngân hàng TMCP Kỹ thương (Techcombank)", shortName: "Techcombank" },
  { code: "BIDV", bin: "970418", name: "Ngân hàng TMCP Đầu tư & Phát triển (BIDV)", shortName: "BIDV" },
  { code: "ICB", bin: "970415", name: "Ngân hàng TMCP Công thương (VietinBank)", shortName: "VietinBank" },
  { code: "ACB", bin: "970416", name: "Ngân hàng TMCP Á Châu (ACB)", shortName: "ACB" },
  { code: "VPB", bin: "970432", name: "Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)", shortName: "VPBank" },
  { code: "TPB", bin: "970423", name: "Ngân hàng TMCP Tiên Phong (TPBank)", shortName: "TPBank" },
  { code: "STB", bin: "970403", name: "Ngân hàng TMCP Sài Gòn Thương Tín (Sacombank)", shortName: "Sacombank" },
] as const;

export function normalizeVietQrBankCode(rawCode?: string): string {
  const clean = String(rawCode || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!clean) return "MB";
  if (clean === "MBBANK" || clean === "MBB" || clean === "MBBANKVN" || clean === "970422" || clean === "MB") {
    return "MB";
  }
  if (clean === "VIETCOMBANK" || clean === "970436") return "VCB";
  if (clean === "TECHCOMBANK" || clean === "970407") return "TCB";
  if (clean === "VIETINBANK" || clean === "CTG" || clean === "970415") return "ICB";
  if (clean === "970418") return "BIDV";
  if (clean === "970416") return "ACB";
  if (clean === "VPBANK" || clean === "970432") return "VPB";
  if (clean === "TPBANK" || clean === "970423") return "TPB";
  if (clean === "SACOMBANK" || clean === "970403") return "STB";
  const matched = VIETQR_BANK_PRESETS.find((b) => b.code === clean || b.bin === clean);
  return matched ? matched.code : clean;
}

export function buildVietQrUrl(params: {
  bankCode?: string;
  accountNumber?: string;
  accountName?: string;
  amount: number;
  addInfo: string;
  template?: "qr_only" | "compact2";
}): string {
  const bank = encodeURIComponent(normalizeVietQrBankCode(params.bankCode || DEFAULT_AI_BANK_SETTINGS.bankCode));
  const stk = encodeURIComponent(String(params.accountNumber || DEFAULT_AI_BANK_SETTINGS.accountNumber).replace(/\s+/g, ""));
  const amount = Math.max(0, Math.round(Number(params.amount) || 0));
  const addInfo = encodeURIComponent(params.addInfo || "");
  const accountName = params.accountName ? `&accountName=${encodeURIComponent(params.accountName.trim())}` : "";
  const tpl = params.template || "qr_only";
  return `https://img.vietqr.io/image/${bank}-${stk}-${tpl}.png?amount=${amount}&addInfo=${addInfo}${accountName}`;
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
  maxWidth = 1080,
  quality = 0.78
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const maxHeight = 1440;
  const maxPixels = 1_555_200;

  const decodeViaUrl = (srcUrl: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("IMAGE_DECODE_FAILED"));
      img.src = srcUrl;
    });

  const readAsDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Không thể đọc file ảnh từ thiết bị."));
      reader.onload = () => resolve(String(reader.result || ""));
      reader.readAsDataURL(blob);
    });

  let objectUrl = "";
  try {
    let img: HTMLImageElement;
    try {
      objectUrl = URL.createObjectURL(file);
      img = await decodeViaUrl(objectUrl);
    } catch {
      const rawDataUrl = await readAsDataUrl(file);
      try {
        img = await decodeViaUrl(rawDataUrl);
      } catch {
        throw new Error(
          "Định dạng ảnh chưa hỗ trợ trực tiếp (VD: HEIC). Vui lòng chọn ảnh PNG/JPG hoặc chụp màn hình."
        );
      }
    }

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error("Không đọc được kích thước ảnh. Vui lòng thử chọn lại ảnh.");
    }

    const scaleW = width > maxWidth ? maxWidth / width : 1;
    const scaleH = height > maxHeight ? maxHeight / height : 1;
    const scaleP = width * height > maxPixels ? Math.sqrt(maxPixels / (width * height)) : 1;
    const scale = Math.min(scaleW, scaleH, scaleP);
    if (scale < 1) {
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Trình duyệt không hỗ trợ xử lý ảnh.");
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const mimeType = "image/jpeg";
    let dataUrl = canvas.toDataURL(mimeType, quality);
    let base64 = dataUrl.split(",")[1] || "";

    // Keep mobile upload payload light (< ~320KB) so GAS + Drive responds fast over 4G
    if (base64.length > 420_000) {
      dataUrl = canvas.toDataURL(mimeType, 0.62);
      base64 = dataUrl.split(",")[1] || "";
    }
    if (!base64) {
      throw new Error("Không thể nén ảnh minh chứng. Vui lòng thử ảnh nhỏ hơn.");
    }
    return { base64, mimeType, previewUrl: dataUrl };
  } finally {
    if (objectUrl) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {}
    }
  }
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
