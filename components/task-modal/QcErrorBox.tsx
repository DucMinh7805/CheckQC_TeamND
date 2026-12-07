"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  cleanStr,
  isStrictQcErrorRatio,
  parseQcErrorCount,
  validateQcErrorPair,
} from "@/lib/helpers";
import { AlertCircle } from "lucide-react";

interface QcErrorBoxProps {
  label: string;
  ratio: string;
  detail: string;
  onRatioChange: (val: string) => void;
  onDetailChange: (val: string) => void;
  readOnly?: boolean;
  detailPlaceholder?: string;
  minRows?: number;
  headerAction?: React.ReactNode;
  topSlot?: React.ReactNode;
  bottomSlot?: React.ReactNode;
}

const calculateRows = (text: string, defaultRows: number = 2) => {
  if (!text) return defaultRows;
  const lines = text.split("\n").length;
  const charEstimate = Math.ceil(text.length / 50);
  return Math.min(7, Math.max(defaultRows, lines, charEstimate));
};

export const QcErrorBox: React.FC<QcErrorBoxProps> = ({
  label,
  ratio,
  detail,
  onRatioChange,
  onDetailChange,
  readOnly = false,
  detailPlaceholder = "Chi tiết câu lỗi (VD: C46: Sai đáp án...)...",
  minRows = 2,
  headerAction,
  topSlot,
  bottomSlot,
}) => {
  const cleanRatio = cleanStr(ratio);
  const hasStrictRatio = isStrictQcErrorRatio(cleanRatio);
  const errorCount = hasStrictRatio ? parseQcErrorCount(cleanRatio) : 0;
  const validationError = !readOnly ? validateQcErrorPair(label, ratio, detail) : null;
  const dynamicRows = calculateRows(detail, minRows);

  const inputRingClass = validationError
    ? "border-rose-500 ring-2 ring-rose-200 dark:ring-rose-900/60 bg-rose-50/40 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200"
    : hasStrictRatio
    ? errorCount > 0
      ? "border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 focus-visible:ring-rose-400"
      : "border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 focus-visible:ring-emerald-400"
    : "border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus-visible:ring-rose-400";

  const detailRingClass = validationError
    ? "border-amber-400 dark:border-amber-600 focus-visible:ring-amber-400"
    : "border-rose-200 dark:border-rose-800 focus-visible:ring-rose-400";

  return (
    <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-rose-200/70 dark:border-rose-900/60 space-y-2 shadow-2xs">
      {/* Hàng tiêu đề: Tên lượt lỗi + Badge số lỗi + Nút phụ (Chèn link) + Ô nhập tỷ lệ X/Y */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <label className="text-xs font-extrabold uppercase tracking-wider text-rose-900 dark:text-rose-300 whitespace-nowrap">
            {label}
          </label>

          {validationError ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800 whitespace-nowrap">
              <AlertCircle className="w-3 h-3 shrink-0" />
              <span>Chưa đủ X/Y</span>
            </span>
          ) : hasStrictRatio ? (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10.5px] font-black whitespace-nowrap ${
                errorCount > 0
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                  : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
              }`}
            >
              {errorCount} lỗi
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10.5px] font-bold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 whitespace-nowrap">
              0 lỗi
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {headerAction}

          <div className="flex items-center gap-1.5">
            <span className="text-[10.5px] font-extrabold text-slate-500 dark:text-slate-400 uppercase hidden sm:inline">
              Số lỗi:
            </span>
            <Input
              type="text"
              inputMode="text"
              value={ratio}
              onChange={(e) => onRatioChange(e.target.value)}
              readOnly={readOnly}
              placeholder={readOnly ? "-" : "VD: 2/50"}
              aria-label={`Tỷ lệ lỗi ${label} (dạng X/Y)`}
              title="Nhập bắt buộc đủ 2 số nguyên dạng X/Y (VD: 2/50)"
              className={`w-24 sm:w-28 h-8 rounded-xl text-center font-black text-xs tracking-wide transition-all placeholder:font-semibold placeholder:text-slate-400/80 ${
                readOnly
                  ? "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-default border-slate-200 dark:border-slate-700"
                  : inputRingClass
              }`}
            />
          </div>
        </div>
      </div>

      {/* Slot chèn link (dùng trong TaskModal nếu cần) */}
      {topSlot}

      {/* Khung Nội dung lỗi bên dưới */}
      <Textarea
        value={detail}
        onChange={(e) => onDetailChange(e.target.value)}
        readOnly={readOnly}
        rows={dynamicRows}
        placeholder={detailPlaceholder}
        aria-label={`Nội dung chi tiết ${label}`}
        className={`text-xs sm:text-sm font-semibold rounded-xl p-2.5 resize-y transition-all ${detailRingClass} ${
          readOnly
            ? "bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-default border-slate-200 dark:border-slate-700"
            : "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
        }`}
      />

      {/* Cảnh báo nhắc QC ngay khi nhập thiếu hoặc quên nhập X/Y */}
      {validationError && (
        <div className="flex items-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800 text-[11px] font-bold text-amber-900 dark:text-amber-200 leading-snug">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Slot hiển thị danh sách Link đã trích xuất (dùng trong TaskModal) */}
      {bottomSlot}
    </div>
  );
};
