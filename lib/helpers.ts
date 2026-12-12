import { TaskItem, StatusObj, StatusCode, MonthlyAssignmentsMap } from "@/types";

export const cleanStr = (val: unknown): string => {
  if (val === null || val === undefined) return "";
  return String(val).trim();
};

export type NdWorkCategory =
  | "mcqCopy"
  | "mcqGo"
  | "deToiKhan"
  | "th"
  | "aiCreate"
  | "copyGt"
  | "goGt";

// Phân loại công việc ND chỉ theo cột K (Note) và L (Leader Check).
// Tên đề không phải là tiêu chí tính lương. "AI khẩn" và "Đề khẩn" là MCQ gõ.
export const classifyNdWork = (input: {
  note?: unknown;
  leaderCheck?: unknown;
}): NdWorkCategory => {
  const normalise = (value: unknown) => cleanStr(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const leader = normalise(input.leaderCheck);
  const note = normalise(input.note);
  // Cột K/L là nguồn nghiệp vụ chuẩn và duy nhất. Không dùng tên đề để phân
  // loại lương, kể cả khi K/L trống, để tránh tên đề vô tình đổi loại công việc.
  const taggedSignals = `${leader}\n${note}`.trim();
  const signals = taggedSignals;
  const has = (value: string) => signals.includes(value);

  // 1. CopyGT (Copy giải thích): Chỉ nhận 'copy gt', 'copygt', 'coppy gt', 'copy giai thich', 'coppy giai thich'
  // hoặc vừa có copy/coppy/cp VÀ có giai thich / gt. Không xét hóa học, không xét gpt create.
  const isCopy = has("copy") || has("coppy") || /(^|\s)cp($|\s)/.test(signals);
  const isExplanation = has("giai thich") || /(^|\s)gt($|\s)/.test(signals);
  const isCopyGt =
    has("copy gt") ||
    has("copygt") ||
    has("coppy gt") ||
    has("coppygt") ||
    has("copy giai thich") ||
    has("coppy giai thich") ||
    (isCopy && isExplanation);

  // 3. Đề tối khẩn: 'de toi khan', 'toi khan'
  const isUrgent = /(?:de\s*)?toi\s*khan/.test(signals);

  // MCQ gõ / AI khẩn / Đề khẩn / Gõ tay
  const isKhẩn = /(?:de\s*)?khan/.test(signals) && !isUrgent;
  const isManualTyping =
    has("go tay") ||
    has("mcq go") ||
    isKhẩn ||
    /ai\s*khan/.test(signals);

  // 4. Thực hành (TH): 'de thuc hanh', 'thuc hanh', 'th'
  const isPractice =
    /(?:de\s*)?thuc\s*hanh/.test(signals) || /(^|\s)th($|\s)/.test(signals);

  // AI create
  const isAi =
    has("tao ai") ||
    has("ai create") ||
    has("gpt create") ||
    /(^|\s)ai($|\s)/.test(signals);

  // Thứ tự ưu tiên phân loại:
  if (isCopyGt) return "copyGt";
  // 2. Bỏ Gõ GT không cần (không trả về goGt)
  if (isUrgent) return "deToiKhan";
  if (isManualTyping) return "mcqGo";
  if (isPractice) return "th";
  if (isAi) return "aiCreate";
  if (isCopy) return "mcqCopy";

  // 5. Nếu không note gì (hoặc không khớp keyword nào) -> Đưa vào MCQ Copy
  return "mcqCopy";
};

// Khóa dùng để gộp đúng cùng một đề giữa Sheet ND và Sheet QC. Ưu tiên link
// vì tên đề có thể lặp lại trong một kỳ. Khi thiếu link, dùng tổ hợp thông tin
// có đủ tháng, người làm, tên đề và số câu để giảm nguy cơ làm rơi đề trùng tên.
export const getQcTaskIdentity = (input: {
  linkDe?: unknown;
  linkSp?: unknown;
  month?: unknown;
  worker?: unknown;
  title?: unknown;
  questions?: unknown;
}): string => {
  const normalise = (value: unknown) => cleanStr(value).toLowerCase().replace(/\s+/g, " ");
  const linkSp = normalise(input.linkSp);
  // Link sản phẩm có ở cả Sheet ND và Sheet QC; ưu tiên nó để một đề từ hai
  // Sheet luôn có cùng khóa và không bị tính hai lần.
  if (linkSp) return `sp:${linkSp}`;
  const linkDe = normalise(input.linkDe);
  if (linkDe) return `de:${linkDe}`;
  return [
    "fallback",
    normalizeMonthStr(cleanStr(input.month)),
    normalise(input.worker),
    normalise(input.title),
    String(Number(input.questions) || 0),
  ].join(":");
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const getVal = (item: TaskItem, keyName: string): any => {
  if (!item) return "";
  if (item[keyName] !== undefined) return item[keyName];

  // Tìm kiếm key tương đương (bỏ khoảng trắng thừa và không phân biệt hoa thường)
  const normKey = keyName.toLowerCase().replace(/[\s\/\_\-]+/g, "");
  for (const k of Object.keys(item)) {
    if (k.toLowerCase().replace(/[\s\/\_\-]+/g, "") === normKey) {
      return item[k];
    }
  }
  return "";
};

export const formatURL = (url: unknown): string => {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
};

export interface ExtractedLinkItem {
  title: string;
  url: string;
  text?: string;
  raw?: string;
}

// Bóc tách toàn bộ link trong văn bản (hỗ trợ [Tên chữ](url), =HYPERLINK("url", "tên"), hoặc url thuần)
export const extractRichLinks = (text: string): ExtractedLinkItem[] => {
  if (!text) return [];
  const results: ExtractedLinkItem[] = [];
  const seenUrls = new Set<string>();

  // 1. Dạng Markdown: [Chữ hiển thị](https://...)
  const mdRegex = /\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)/g;
  let mdMatch;
  while ((mdMatch = mdRegex.exec(text)) !== null) {
    const title = mdMatch[1].trim();
    const url = formatURL(mdMatch[2]);
    if (!seenUrls.has(url)) {
      results.push({ title: title || "Link tài liệu", url, text: title || "Link tài liệu", raw: mdMatch[0] });
      seenUrls.add(url);
    }
  }

  // 2. Dạng Google Sheet: =HYPERLINK("url", "tên")
  const sheetRegex = /HYPERLINK\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\)/gi;
  let sMatch;
  while ((sMatch = sheetRegex.exec(text)) !== null) {
    const url = formatURL(sMatch[1]);
    const title = sMatch[2].trim();
    if (!seenUrls.has(url)) {
      results.push({ title: title || "Link tài liệu", url, text: title || "Link tài liệu", raw: sMatch[0] });
      seenUrls.add(url);
    }
  }

  // 3. Dạng [Tên: https://...] hoặc (Tên: https://...) hoặc (Link Tên: https://...)
  const bracketRegex = /[\[\(]([a-zA-Z0-9\u00C0-\u1EF9\s\_\-]+)?(?:\s*Link)?:\s*(https?:\/\/[^\s\]\)]+)[\]\)]/gi;
  let bMatch;
  while ((bMatch = bracketRegex.exec(text)) !== null) {
    const title = bMatch[1]?.trim() || "Minh chứng";
    const url = formatURL(bMatch[2]);
    if (!seenUrls.has(url)) {
      results.push({ title: title, url, text: title, raw: bMatch[0] });
      seenUrls.add(url);
    }
  }

  // 4. Dạng text có prefix: Minh chứng: https://... hoặc Slide: https://...
  const prefixRegex = /(?:^|\n|\r)([a-zA-Z0-9\u00C0-\u1EF9\s\_\-]+):\s*(https?:\/\/[^\s]+)/gi;
  let prMatch;
  while ((prMatch = prefixRegex.exec(text)) !== null) {
    const title = prMatch[1].trim();
    const url = formatURL(prMatch[2]);
    if (!seenUrls.has(url)) {
      results.push({ title: title || "Link đính kèm", url, text: title || "Link đính kèm", raw: prMatch[0] });
      seenUrls.add(url);
    }
  }

  // 5. Dạng URL thuần
  const urlRegex = /(https?:\/\/[^\s\)]+)/g;
  let uMatch;
  while ((uMatch = urlRegex.exec(text)) !== null) {
    const url = formatURL(uMatch[1]);
    if (!seenUrls.has(url)) {
      results.push({ title: "Đường dẫn đính kèm", url, text: "Đường dẫn đính kèm", raw: uMatch[0] });
      seenUrls.add(url);
    }
  }

  return results;
};


export const formatDateTime = (dateStr: string): string => {
  if (!dateStr) return "";
  const cleaned = cleanStr(dateStr);
  if (!cleaned) return "";

  if (cleaned.includes("tháng") || cleaned.includes("h:") || cleaned.includes("p,")) {
    return cleaned;
  }

  try {
    const d = new Date(cleaned);
    if (!isNaN(d.getTime())) {
      const hours = d.getHours().toString().padStart(2, "0");
      const mins = d.getMinutes().toString().padStart(2, "0");
      const day = d.getDate();
      const month = d.getMonth() + 1;
      return `${hours}h:${mins}p, ${day} tháng ${month}`;
    }
  } catch (e) {}

  return cleaned;
};

// Chuẩn hóa định dạng ID/Tháng (hỗ trợ nhập tay "8/2026", "08/2026", "8.2026", "Tháng 8.2026", "Tháng 8/2026", "T8.2026", "00:00:00 1/8/2026")
export const normalizeMonthStr = (str: string): string => {
  if (!str) return "";
  const cleaned = cleanStr(str)
    .replace(/^tháng\s*/i, "")
    .replace(/^t\s*/i, "")
    .trim();
  
  // Chuẩn hóa dạng phụ "8.1.2026", "8.1/2026", "08.1.2026", "Tháng 8.1.2026", hoặc gõ tắt "8.1", "08.1" -> "8.1/2026"
  const subMatch = cleaned.match(/^0?(\d{1,2})\.1(?:[\.\/](\d{4}))?$/);
  if (subMatch) {
    const month = parseInt(subMatch[1], 10);
    const year = subMatch[2] || "2026";
    return `${month}.1/${year}`;
  }

  // Chuẩn hóa dạng chuẩn "08/2026", "8/2026", "8.2026", "08.2026", hoặc gõ tắt "8", "9" -> "8/2026", "9/2026"
  const mMatch = cleaned.match(/^0?(\d{1,2})(?:[\.\/](\d{4}))?$/);
  if (mMatch) {
    const month = parseInt(mMatch[1], 10);
    const year = mMatch[2] || "2026";
    return `${month}/${year}`;
  }

  // Trường hợp Google Sheet tự ép kiểu ngày: "00:00:00 1/8/2026" hoặc "01/08/2026 00:00:00"
  const dmyMatch = cleaned.match(/(\d{1,2})[\.\/](\d{1,2})[\.\/](\d{4})/);
  if (dmyMatch) {
    const month = parseInt(dmyMatch[2], 10);
    const year = dmyMatch[3];
    return `${month}/${year}`;
  }

  return cleaned;
};

// Kiểm tra đề có thuộc kỳ lương QC được chọn hay không. Đề tồn được hiển thị
// ở kỳ phụ để tiện đối chiếu (T8 -> 8.1), đồng thời cộng vào lương tháng kế
// tiếp (T8 -> T9). Đây là hai góc xem của cùng một tập đề.
export const isTaskInQcSalaryMonth = (
  originMonthStr: string | null | undefined,
  noteText: string | null | undefined,
  leaderCheckText: string | null | undefined,
  selectedMonth: string
): boolean => {
  if (!selectedMonth || selectedMonth === "ALL") return true;

  const targetMonthNorm = normalizeMonthStr(selectedMonth);
  const originMonthNorm = normalizeMonthStr(originMonthStr || "");

  const combinedNote = `${cleanStr(noteText)} ${cleanStr(leaderCheckText)}`.toLowerCase();

  // Kiểm tra từ khóa "đề tồn" / "tồn" (ví dụ "đề tồn t8", "tồn t8", "tồn tháng 8", "đề tồn", "de ton", "tồn t11", "tồn t12")
  const tonMatch = combinedNote.match(/(?:đề\s*)?t[ồo]n\s*(?:t|tháng\s*)?(\d{1,2}(?:\.\d{1,2})?)/i) || 
                   (combinedNote.includes("đề tồn") || combinedNote.includes("de ton") ? true : null);

  const subMonthMatch = originMonthNorm.match(/^(\d{1,2})\.1(?:\/(\d{4}))?/);

  if (tonMatch || subMonthMatch) {
    let tonMonthNum = 0;
    if (Array.isArray(tonMatch) && tonMatch[1]) {
      tonMonthNum = parseFloat(tonMatch[1]);
    } else if (subMonthMatch) {
      tonMonthNum = parseInt(subMonthMatch[1], 10);
    } else if (originMonthNorm) {
      const m = originMonthNorm.match(/^(\d{1,2})/);
      if (m) tonMonthNum = parseFloat(m[1]);
    }

    // Nếu note có ghi đích đến cụ thể (ví dụ "tính t9", "lương t9", "tính t12", "lương t12")
    const explicitMatch = combinedNote.match(/(?:t[íi]nh|l[ươu]ng(?:\s*qc)?|chuy[ểe]n\s*sang)\s*t(?:háng)?\s*(\d{1,2}(?:\.\d{1,2})?)/i);
    if (explicitMatch && explicitMatch[1]) {
      const dest = explicitMatch[1];
      if (targetMonthNorm.startsWith(`${dest}/`)) {
        return true;
      }
      return false;
    }

    // Đề tồn hiện ở cả kỳ phụ để đối chiếu (8.1) và tháng lương kế tiếp (9).
    const nextMonthNum = tonMonthNum === 12 ? 1 : tonMonthNum + 1;
    const originYearMatch = originMonthNorm.match(/\/(\d{4})$/);
    const targetYearMatch = targetMonthNorm.match(/\/(\d{4})$/);
    const expectedYear = originYearMatch
      ? Number(originYearMatch[1]) + (tonMonthNum === 12 ? 1 : 0)
      : targetYearMatch
        ? Number(targetYearMatch[1])
        : undefined;
    if (targetMonthNorm.startsWith(`${nextMonthNum}/`) &&
      (!expectedYear || targetMonthNorm.endsWith(`/${expectedYear}`))) {
      return true;
    }

    if (targetMonthNorm.startsWith(`${tonMonthNum}.1/`) &&
      (!originYearMatch || targetMonthNorm.endsWith(`/${originYearMatch[1]}`))) {
      return true;
    }

    return false;
  }

  // Trường hợp bình thường: khớp đúng tháng
  return (
    originMonthNorm === targetMonthNorm ||
    originMonthNorm.replace("/", ".") === targetMonthNorm.replace("/", ".")
  );
};

const QC_NON_ERROR_WORDS = [
  "không",
  "ko",
  "k",
  "none",
  "0",
  "-",
  "pass",
  "ok",
  "đạt",
  "xong",
  "đã sửa",
  "fixed",
];

// Kiểm tra tiền tố trước X/Y trên dòng đầu có phải nhãn/ký hiệu mở đầu hợp lệ hay không
// (VD: "C2/59", "Lỗi 2/59:", "Lỗi lần 1: 2/59", "1: 1/89", "2/59:"), tránh nhầm câu mô tả như "C46: Sai đ.a (171/100.000)"
const isValidErrorRatioPrefix = (rawPrefix: string): boolean => {
  const norm = cleanStr(rawPrefix)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (!norm) return true;
  const headerTokenRegex =
    /^(?:[-•*()\s\[\]:.]*(?:(?:bat\s*)?loi(?:\s*lan)?(?:\s*\d+)?|lan\s*\d+|so\s*loi|check|l\s*\d+|\d+\s*(?=[:.\)\-])|c(?:au)?(?=\s*[-•*()\s\[\]:.]*$)))+[-•*()\s\[\]:.]*$/;
  return headerTokenRegex.test(norm);
};

export interface ParsedQcErrorField {
  ratio: string;
  detail: string;
  errorCount: number;
  hasValidRatio: boolean;
}

/**
 * Tách 1 ô lỗi từ Google Sheet thành 2 phần:
 * - Tỷ lệ X/Y chuẩn (chỉ xét dòng đầu tiên)
 * - Nội dung chi tiết (phần còn lại sau X/Y trên dòng 1 + các dòng bên dưới)
 * Nếu dòng 1 không có dạng X/Y nguyên hợp lệ -> errorCount = 0.
 */
export const splitQcErrorField = (text: string | null | undefined): ParsedQcErrorField => {
  if (!text) return { ratio: "", detail: "", errorCount: 0, hasValidRatio: false };
  const cleaned = String(text).trim();
  if (!cleaned) return { ratio: "", detail: "", errorCount: 0, hasValidRatio: false };

  if (QC_NON_ERROR_WORDS.includes(cleaned.toLowerCase())) {
    return { ratio: "", detail: cleaned, errorCount: 0, hasValidRatio: false };
  }

  // Khôi phục trường hợp Google Sheet cũ tự biến tỷ lệ "3/12" thành Date ("00:00:00 3/12/2026")
  const sheetAutoDateMatch = cleaned.match(/^00:00:00\s+(\d{1,2})\/(\d{1,2})\/\d{4}$/);
  if (sheetAutoDateMatch) {
    const xNum = parseInt(sheetAutoDateMatch[1], 10);
    const yNum = parseInt(sheetAutoDateMatch[2], 10);
    return {
      ratio: `${xNum}/${yNum}`,
      detail: "",
      errorCount: Number.isFinite(xNum) ? xNum : 0,
      hasValidRatio: true,
    };
  }

  const rawLines = cleaned.split(/\r?\n/);
  const firstLine = (rawLines[0] || "").trim();
  const remainingLines = rawLines.slice(1).join("\n").trim();

  if (QC_NON_ERROR_WORDS.includes(firstLine.toLowerCase()) && !remainingLines) {
    return { ratio: "", detail: cleaned, errorCount: 0, hasValidRatio: false };
  }

  // Tìm cụm X/Y nguyên ở đầu dòng đầu tiên (không lấy số thập phân 1.5/20, 171/100.000 hay ngày dd/mm/yyyy)
  const xyMatch = firstLine.match(/(\d+)\s*\/\s*(\d+)(?!\d)(?!\s*(?:[.,]\d|\/\s*\d))/);
  const prevChar = xyMatch && xyMatch.index && xyMatch.index > 0 ? firstLine[xyMatch.index - 1] : "";
  if (xyMatch && xyMatch.index !== undefined && (!prevChar || !/[\d.,\/]/.test(prevChar))) {
    const rawPrefix = firstLine.slice(0, xyMatch.index);
    if (isValidErrorRatioPrefix(rawPrefix)) {
      const xNum = parseInt(xyMatch[1], 10);
      const yNum = parseInt(xyMatch[2], 10);
      const ratio = `${xNum}/${yNum}`;
      const afterRatio = firstLine.slice(xyMatch.index + xyMatch[0].length);
      const restFirstLine = afterRatio.replace(/^[\)\]\s]*[:;\-\.\s]*/, "").trim();
      const detail = [restFirstLine, remainingLines].filter(Boolean).join("\n");
      return {
        ratio,
        detail,
        errorCount: Number.isFinite(xNum) ? xNum : 0,
        hasValidRatio: true,
      };
    }
  }

  // Nếu dòng đầu chỉ ghi dở số (VD "2", "2/", "/50") từ Sheet sửa tay -> đưa vào ô tỷ lệ để QC thấy và sửa lại
  if (/^(?:\d+\s*\/?|\/\s*\d+)$/.test(firstLine)) {
    return {
      ratio: firstLine,
      detail: remainingLines,
      errorCount: 0,
      hasValidRatio: false,
    };
  }

  // Không có X/Y ở dòng đầu (VD văn bản thuần như hàng 133) -> tổng lỗi = 0, giữ nguyên toàn bộ nội dung
  return {
    ratio: "",
    detail: cleaned,
    errorCount: 0,
    hasValidRatio: false,
  };
};

/**
 * Ghép 2 khung (Số tỷ lệ X/Y + Nội dung) để lưu vào 1 ô Google Sheet:
 * - Dòng 1: X/Y (nếu có)
 * - Dòng tiếp theo: Nội dung chi tiết (nếu có)
 */
export const combineQcErrorField = (ratio: string, detail: string): string => {
  const r = normalizeQcErrorRatio(ratio);
  const d = cleanStr(detail);
  if (r && d) return `${r}\n${d}`;
  if (r) return r;
  return d;
};

/**
 * Chuẩn hóa nhẹ tỷ lệ X/Y khi lưu (bỏ khoảng trắng quanh dấu "/", giữ nguyên nếu đang nhập dở)
 */
export const normalizeQcErrorRatio = (ratio: string): string => {
  const r = cleanStr(ratio);
  if (!r) return "";
  const m = r.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (m) return `${parseInt(m[1], 10)}/${parseInt(m[2], 10)}`;
  return r;
};

/**
 * Kiểm tra ô tỷ lệ có đúng định dạng bắt buộc X/Y nguyên không (VD: 2/50)
 */
export const isStrictQcErrorRatio = (ratio: string): boolean => {
  return /^\d+\s*\/\s*\d+$/.test(cleanStr(ratio));
};

/**
 * Kiểm tra hợp lệ cặp (Tỷ lệ X/Y, Nội dung lỗi) trước khi Lưu / Gửi ND / Duyệt.
 * Trả về thông báo lỗi tiếng Việt nếu chưa đạt, hoặc null nếu hợp lệ.
 */
export const validateQcErrorPair = (
  label: string,
  ratio: string,
  detail: string
): string | null => {
  const r = cleanStr(ratio);
  const d = cleanStr(detail);

  if (r !== "" && !isStrictQcErrorRatio(r)) {
    return `${label}: Số lỗi "${r}" chưa hợp lệ — hãy nhập đủ 2 số cách nhau dấu "/" (VD: 2/50).`;
  }

  if (r === "" && d !== "" && !QC_NON_ERROR_WORDS.includes(d.toLowerCase())) {
    return `${label}: Đã ghi nội dung nhưng bạn quên nhập số lỗi ở ô bên cạnh (VD: 2/50).`;
  }

  return null;
};

/**
 * Bóc tách chính xác số lượng lỗi từ ô Lỗi lần 1 / 2 / 3:
 * - Chỉ xét dòng đầu tiên và bắt buộc có cấu trúc X/Y nguyên (VD "1/45", "C2/59", "Lỗi 2/59:").
 * - Nếu dòng đầu không có X/Y -> trả về 0 (không tự suy đoán hoặc cộng các phân số trong nội dung giải thích).
 */
export const parseQcErrorCount = (text: string | null | undefined): number => {
  return splitQcErrorField(text).errorCount;
};

/**
 * Tính tổng số lỗi (Lần 1 + Lần 2 + Lần 3) của 1 đề bài dùng chung cho Bảng Lương QC & KPI Cá nhân
 */
export const sumTaskQcErrors = (task: TaskItem): number => {
  return (
    parseQcErrorCount(getVal(task, "Lỗi lần 1")) +
    parseQcErrorCount(getVal(task, "Lỗi lần 2")) +
    parseQcErrorCount(getVal(task, "Lỗi lần 3"))
  );
};

// Kiểm tra trạng thái Done của QC (hỗ trợ cả Sheet ND và Sheet QC với mọi định dạng)
export const isQcDone = (val: unknown): boolean => {
  if (!val) return false;
  if (val === true) return true;
  const s = cleanStr(val).toLowerCase();
  return (
    s === "true" ||
    s === "✅" ||
    s === "☑" ||
    s === "1" ||
    s === "xong" ||
    s === "done" ||
    s === "pass" ||
    s === "đạt" ||
    s === "dat" ||
    s === "hoàn thành"
  );
};

// Tự động nhận diện trạng thái đề dù nhập tay bất kỳ định dạng nào trên Google Sheets
export const getStatusObj = (item: TaskItem): StatusObj => {
  if (!item) {
    return {
      code: "PENDING",
      label: "Chờ duyệt",
      style: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
      iconName: "Clock",
    };
  }

  const rawQcDone = cleanStr(
    getVal(item, "QC done") ||
    getVal(item, "QC Done") ||
    getVal(item, "Trạng thái QC") ||
    getVal(item, "Trạng thái") ||
    getVal(item, "Status") ||
    getVal(item, "Duyệt") ||
    getVal(item, "Ket qua") ||
    getVal(item, "Kết quả")
  ).toUpperCase();

  const l1 = cleanStr(getVal(item, "Lỗi lần 1"));
  const l2 = cleanStr(getVal(item, "Lỗi lần 2"));
  const l3 = cleanStr(getVal(item, "Lỗi lần 3"));

  // Các biến thể người dùng có thể gõ trên Sheet cho Đã Pass: ✅, TRUE, 1, PASS, ĐÃ PASS, OK, DONE, ĐẠT...
  const passKeywords = ["✅", "TRUE", "1", "PASS", "ĐÃ PASS", "DA PASS", "OK", "DONE", "XONG", "ĐẠT", "DAT", "PASSED", "HOÀN THÀNH", "HOAN THANH"];
  if (passKeywords.some((k) => rawQcDone === k || rawQcDone.includes(k))) {
    return {
      code: "PASS",
      label: "Đã Pass",
      style: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
      iconName: "CheckCircle2",
    };
  }

  // Các biến thể người dùng có thể gõ trên Sheet cho QC Sai: ❌, QC SAI, SAI, FALSE, 0, FAIL...
  const wrongKeywords = ["❌", "QC SAI", "SAI", "FALSE", "0", "FAIL", "LOI QC", "LỖI QC", "REJECT", "KHÔNG ĐẠT", "KHONG DAT"];
  if (wrongKeywords.some((k) => rawQcDone === k || rawQcDone.includes(k))) {
    return {
      code: "WRONG",
      label: "QC Sai",
      style: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
      iconName: "AlertTriangle",
    };
  }

  // Nếu có nội dung lỗi thực tế và không phải từ khóa phủ định
  const nonErrorWords = ["không", "ko", "k", "none", "0", "-", "null", "undefined", "đã sửa", "da sua", "fixed", "pass", "ok", "đạt", "xong"];
  const isErr1 = l1 && !nonErrorWords.includes(l1.toLowerCase().trim());
  const isErr2 = l2 && !nonErrorWords.includes(l2.toLowerCase().trim());
  const isErr3 = l3 && !nonErrorWords.includes(l3.toLowerCase().trim());

  if (isErr1 || isErr2 || isErr3) {
    return {
      code: "ERROR",
      label: "Đang lỗi",
      style: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
      iconName: "XCircle",
    };
  }

  return {
    code: "PENDING",
    label: "Chờ duyệt",
    style: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    iconName: "Clock",
  };
};

export const isMultiError = (item: TaskItem): boolean => {
  let count = 0;
  const l1 = cleanStr(getVal(item, "Lỗi lần 1"));
  const l2 = cleanStr(getVal(item, "Lỗi lần 2"));
  const l3 = cleanStr(getVal(item, "Lỗi lần 3"));
  if (l1 && !["không", "ko", "k", "none", "0", "-"].includes(l1.toLowerCase())) count++;
  if (l2 && !["không", "ko", "k", "none", "0", "-"].includes(l2.toLowerCase())) count++;
  if (l3 && !["không", "ko", "k", "none", "0", "-"].includes(l3.toLowerCase())) count++;
  return count >= 2;
};

export const isPending3Days = (item: TaskItem): boolean => {
  const status = getStatusObj(item);
  if (status.code !== "PENDING" && status.code !== "ERROR") return false;

  const timeStr = cleanStr(getVal(item, "Thời gian"));
  if (!timeStr) return false;

  try {
    const match = timeStr.match(/(\d+)\s+tháng\s+(\d+)/i);
    if (match) {
      const day = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1;
      const currentYear = new Date().getFullYear();
      const taskDate = new Date(currentYear, month, day);
      const now = new Date();
      const diffMs = now.getTime() - taskDate.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      return diffDays > 3;
    }
  } catch (e) {
    return false;
  }
  return false;
};

// Phân tích định dạng ID/Tháng (e.g. "8/2026", "11.1/2026", "12/2026") thành số để sắp xếp mới nhất lên đầu
export const parseMonthYear = (str: string): number => {
  if (!str) return 0;
  const norm = normalizeMonthStr(str);
  const parts = norm.split("/");
  if (parts.length === 2) {
    const m = parseFloat(parts[0]) || 0;
    const y = parseInt(parts[1], 10) || 0;
    return y * 1000 + Math.round(m * 10); // VD: 12/2026 -> 2026120, 11.1/2026 -> 2026111, 11/2026 -> 2026110
  }
  return 0;
};

// Sắp xếp mảng tháng theo thứ tự thời gian mới nhất lên đầu
export const sortMonthsChronological = (months: string[]): string[] => {
  return [...months].sort((a, b) => parseMonthYear(b) - parseMonthYear(a));
};

// Quy đổi tháng phụ (9.1/2026 -> 9/2026) về tháng chính của Sheet ND
export const stripSubMonth = (monthStr: string): string => {
  const norm = normalizeMonthStr(monthStr);
  return norm.replace(/^(\d{1,2})\.1\//, "$1/");
};

// Dò ngược đề từ Sheet QC về đúng tab tháng gốc trên Sheet ND (ưu tiên Người làm + Link SP -> Link SP -> Người làm + Tên đề -> Tên đề -> fallback ID/tháng)
export const createNdMonthResolver = (monthlyAssignments: MonthlyAssignmentsMap | null | undefined) => {
  const normText = (val: unknown) =>
    cleanStr(val)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ");
  const normUrl = (val: unknown) => cleanStr(val).toLowerCase().replace(/\s+/g, "").replace(/\/+$/, "");

  const byWorkerLinkSp = new Map<string, string>();
  const byLinkSp = new Map<string, string>();
  const byWorkerTitle = new Map<string, string>();
  const byTitle = new Map<string, string | null>();

  if (monthlyAssignments && typeof monthlyAssignments === "object") {
    Object.entries(monthlyAssignments).forEach(([tabName, tasksArr]) => {
      if (!Array.isArray(tasksArr)) return;
      const ndMonth = stripSubMonth(tabName);
      if (!ndMonth) return;

      tasksArr.forEach((t) => {
        const sp = normUrl(t.link_sp);
        const title = normText(t.task_title);
        const worker = normText(t.worker_name);

        if (worker && sp && !byWorkerLinkSp.has(`${worker}::${sp}`)) {
          byWorkerLinkSp.set(`${worker}::${sp}`, ndMonth);
        }
        if (sp && !byLinkSp.has(sp)) {
          byLinkSp.set(sp, ndMonth);
        }
        if (worker && title && !byWorkerTitle.has(`${worker}::${title}`)) {
          byWorkerTitle.set(`${worker}::${title}`, ndMonth);
        }
        if (title) {
          if (!byTitle.has(title)) byTitle.set(title, ndMonth);
          else if (byTitle.get(title) !== ndMonth) byTitle.set(title, null);
        }
      });
    });
  }

  return (task: TaskItem): string => {
    const sp = normUrl(getVal(task, "Link sản phẩm"));
    const title = normText(getVal(task, "Tên đề"));
    const worker = normText(getVal(task, "Ai làm"));

    if (worker && sp && byWorkerLinkSp.has(`${worker}::${sp}`)) {
      return byWorkerLinkSp.get(`${worker}::${sp}`)!;
    }
    if (sp && byLinkSp.has(sp)) {
      return byLinkSp.get(sp)!;
    }
    if (worker && title && byWorkerTitle.has(`${worker}::${title}`)) {
      return byWorkerTitle.get(`${worker}::${title}`)!;
    }
    if (title && byTitle.get(title)) {
      return byTitle.get(title)!;
    }
    return stripSubMonth(getVal(task, "ID/ tháng") || getVal(task, "ID/tháng"));
  };
};

export const exportTasksToCSV = (tasks: TaskItem[], selectedMonth: string) => {
  if (!tasks || tasks.length === 0) {
    alert("Không có dữ liệu đề bài để xuất báo cáo!");
    return;
  }

  const headers = [
    "STT",
    "Tháng",
    "Thời gian",
    "Tên đề",
    "Số câu",
    "Ai làm",
    "QC phụ trách",
    "Trạng thái QC",
    "Link sản phẩm",
    "Link minh chứng",
    "Lỗi lần 1",
    "Lỗi lần 2",
    "Lỗi lần 3",
    "Nội dung phản hồi",
    "Phản hồi QC",
    "Ghi chú (Note)",
  ];

  const rows = tasks.map((task, idx) => {
    const status = getStatusObj(task);
    return [
      idx + 1,
      `"${getVal(task, "ID/ tháng") || getVal(task, "ID/tháng") || ""}"`,
      `"${getVal(task, "Thời gian") || ""}"`,
      `"${cleanStr(getVal(task, "Tên đề")).replace(/"/g, '""')}"`,
      getVal(task, "Số câu") || 0,
      `"${getVal(task, "Ai làm") || ""}"`,
      `"${getVal(task, "QC") || ""}"`,
      `"${status.label}"`,
      `"${getVal(task, "Link sản phẩm") || ""}"`,
      `"${getVal(task, "Minh chứng") || ""}"`,
      `"${cleanStr(getVal(task, "Lỗi lần 1")).replace(/"/g, '""')}"`,
      `"${cleanStr(getVal(task, "Lỗi lần 2")).replace(/"/g, '""')}"`,
      `"${cleanStr(getVal(task, "Lỗi lần 3")).replace(/"/g, '""')}"`,
      `"${cleanStr(getVal(task, "Nội Dung Phản hồi")).replace(/"/g, '""')}"`,
      `"${cleanStr(getVal(task, "Phản hồi của QC")).replace(/"/g, '""')}"`,
      `"${cleanStr(getVal(task, "Note")).replace(/"/g, '""')}"`,
    ].join(",");
  });

  const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const dateStr = new Date().toISOString().slice(0, 10);
  link.setAttribute(
    "href",
    url
  );
  link.setAttribute(
    "download",
    `Bao_Cao_QC_NoiDung_${selectedMonth === "ALL" ? "TatCa" : selectedMonth.replace("/", "_")}_${dateStr}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// Xuất file CSV báo cáo số câu QC
export const exportQcQuestionStatsToCSV = (
  qcQuestionStats: Array<{
    qcName: string;
    totalAssignedTasks: number;
    totalAssignedQuestions: number;
    totalCheckedQuestions: number;
    completionRate: number;
    tasksList?: Array<{
      qc_done?: boolean;
      task_title?: string;
      so_cau?: number;
      worker_name?: string;
      link_de?: string;
      link_sp?: string;
      note?: string;
    }>;
  }>,
  teamTotals: {
    totalTasks: number;
    totalAssignedQuestions: number;
    totalCheckedQuestions: number;
    completionRate: number;
  } | null | undefined,
  monthName: string
) => {
  if (!qcQuestionStats || qcQuestionStats.length === 0) return;

  let csv = "\uFEFF";
  csv += `BÁO CÁO TIẾN ĐỘ & SỐ CÂU QC - ${monthName}\r\n\r\n`;
  csv += "Nhân sự QC,Tổng đề giao,Tổng số câu giao,Số câu đã check,Tỷ lệ hoàn thành (%)\r\n";

  qcQuestionStats.forEach((q) => {
    csv += `"${q.qcName}",${q.totalAssignedTasks},${q.totalAssignedQuestions},${q.totalCheckedQuestions},"${q.completionRate}%"\r\n`;
  });

  if (teamTotals) {
    csv += `\r\n"TỔNG TOÀN TEAM",${teamTotals.totalTasks},${teamTotals.totalAssignedQuestions},${teamTotals.totalCheckedQuestions},"${teamTotals.completionRate}%"\r\n\r\n`;
  }

  csv += "CHI TIẾT ĐỀ BÀI TỪNG QC\r\n";
  csv += "QC,Tên đề,Số câu thực,Người làm,Trạng thái QC,Link đề,Link SP,Ghi chú\r\n";

  qcQuestionStats.forEach((q) => {
    (q.tasksList || []).forEach((t) => {
      const statusText = t.qc_done ? "Đã check" : "Chưa check";
      csv += `"${q.qcName}","${cleanStr(t.task_title).replace(/"/g, '""')}",${t.so_cau},"${cleanStr(t.worker_name)}","${statusText}","${t.link_de || ""}","${t.link_sp || ""}","${cleanStr(t.note).replace(/"/g, '""')}"\r\n`;
    });
  });

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `BaoCao_SoCau_QC_${monthName.replace(/[\s\.\/]/g, "_")}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// Xuất file CSV bảng tính lương & lỗi QC
export const exportQcSalaryStatsToCSV = (
  qcSalaryStats: Array<{
    qcName: string;
    role?: string;
    doneTasksCount?: number;
    doneQuestionsCount?: number;
    totalErrorsChecked?: number;
    totalSalary?: number;
  }>,
  totals: { doneTasks: number; doneQuestions: number; totalErrors: number; grandSalary?: number },
  monthName: string
) => {
  if (!qcSalaryStats || qcSalaryStats.length === 0) return;

  let csv = "\uFEFF";
  csv += `BẢNG TÍNH LƯƠNG & LỖI QC - ${monthName}\r\n\r\n`;
  csv += "Nhân sự QC,Vai trò,Số đề đã check,Số câu đã check,Số lỗi đã check,Tổng tiền (VNĐ)\r\n";

  qcSalaryStats.forEach((q) => {
    csv += `"${q.qcName}","${q.role || "QC"}",${q.doneTasksCount || 0},${q.doneQuestionsCount || 0},${q.totalErrorsChecked || 0},${q.totalSalary || 0}\r\n`;
  });

  if (totals) {
    csv += `\r\n"TỔNG CỘNG","-",${totals.doneTasks},${totals.doneQuestions},${totals.totalErrors},${totals.grandSalary || 0}\r\n`;
  }

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `Bang_Tinh_Luong_Loi_QC_${monthName.replace(/[\s\.\/]/g, "_")}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export interface ParsedSheetNdRow {
  taskTitle: string;
  soCau: string;
  workerName: string;
  qcName: string;
  linkSp: string;
  rowCount: number;
}

const parseTsvGrid = (rawText: string): string[][] => {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < rawText.length; i++) {
    const ch = rawText[i];
    const next = rawText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"' && currentCell.length === 0) {
      inQuotes = true;
    } else if (ch === "\t") {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== "")) rows.push(currentRow);
      currentRow = [];
      currentCell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== "")) rows.push(currentRow);
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c !== "")) rows.push(currentRow);

  return rows;
};

/**
 * Giải mã 1 hàng copy trực tiếp từ Google Sheet ND
 * Hỗ trợ đầy đủ cả khi copy từ cột B (Tên đề → Link sản phẩm) lẫn lỡ copy dư cột A (Môn) hoặc cột J (Link đề).
 */
export const parseSheetNdClipboardRow = (rawText: string): ParsedSheetNdRow | null => {
  if (!rawText || !rawText.trim()) return null;

  const rows = parseTsvGrid(rawText);
  if (rows.length === 0) return null;

  const isBoolToken = (v: string) => /^(true|false|☑|☐|✅|✓)$/i.test(v.trim());
  const isHttpUrl = (v: string) => /^https?:\/\//i.test(v.trim());
  const extractIntStr = (v: string) => {
    const m = v.trim().match(/^(\d{1,5})$/);
    return m ? m[1] : "";
  };

  for (const cols of rows) {
    if (cols.length < 2) continue;

    // 1. Khớp chuẩn 2 cột checkbox của Sheet ND: ND done (i) và QC done (i + 3)
    for (let i = 2; i <= cols.length - 4; i++) {
      if (isBoolToken(cols[i]) && isBoolToken(cols[i + 3])) {
        const hasDueCol = i >= 3;
        const taskTitle = cleanStr(hasDueCol ? cols[i - 3] : cols[0]);
        const soCau = extractIntStr(hasDueCol ? cols[i - 1] : cols[1]);
        const workerName = cleanStr(cols[i + 1]);
        const qcName = cleanStr(cols[i + 2]);
        const rawLink = cols[i + 4] || "";
        const linkSp = isHttpUrl(rawLink) ? rawLink.trim() : "";

        if (taskTitle || workerName || linkSp) {
          return {
            taskTitle,
            soCau,
            workerName,
            qcName,
            linkSp,
            rowCount: rows.length,
          };
        }
      }
    }

    // 2. Fallback: chỉ có 1 cột checkbox ND done (VD: QC copy thiếu cột QC done & Link)
    for (let i = 2; i <= cols.length - 2; i++) {
      if (isBoolToken(cols[i])) {
        const hasDueCol = i >= 3;
        const taskTitle = cleanStr(hasDueCol ? cols[i - 3] : cols[0]);
        const soCau = extractIntStr(hasDueCol ? cols[i - 1] : cols[1]);
        const workerName = cleanStr(cols[i + 1]);
        const qcName = cleanStr(cols[i + 2] || "");
        const linkSp = (cols.slice(i + 3).find(isHttpUrl) || "").trim();

        if (taskTitle || workerName || linkSp) {
          return {
            taskTitle,
            soCau,
            workerName,
            qcName,
            linkSp,
            rowCount: rows.length,
          };
        }
      }
    }

    // 3. Fallback mềm: không có cột TRUE/FALSE nhưng có tab ngăn cách
    const urlIdx = cols.findIndex(isHttpUrl);
    const numIdx = cols.findIndex((c, idx) => idx > 0 && idx !== urlIdx && /^\d{1,5}$/.test(c.trim()));
    const linkSp = urlIdx >= 0 ? cols[urlIdx].trim() : "";
    const soCau = numIdx >= 0 ? cols[numIdx].trim() : "";
    const isShortDate = (v: string) => /^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(v.trim());
    const textBeforeNum = cols
      .slice(0, numIdx > 0 ? numIdx : cols.length)
      .filter((c, idx) => idx !== urlIdx && c.trim() !== "" && !isShortDate(c) && !isBoolToken(c));
    const taskTitle = cleanStr(textBeforeNum[textBeforeNum.length - 1] || cols[0]);
    const peopleAfterNum =
      numIdx >= 0
        ? cols
            .slice(numIdx + 1)
            .filter((c, idx) => numIdx + 1 + idx !== urlIdx && c.trim() !== "" && !isBoolToken(c) && !isHttpUrl(c))
        : [];
    const workerName = cleanStr(peopleAfterNum[0] || "");
    const qcName = cleanStr(peopleAfterNum[1] || "");

    if (taskTitle && (soCau || workerName || linkSp)) {
      return {
        taskTitle,
        soCau,
        workerName,
        qcName,
        linkSp,
        rowCount: rows.length,
      };
    }
  }

  return null;
};

