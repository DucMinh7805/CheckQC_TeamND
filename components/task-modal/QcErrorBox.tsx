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
  const charEstimate = Math.ceil(text.length / 60);
  return Math.min(7, Math.max(defaultRows, lines, charEstimate));
};

export const QcErrorBox: React.FC<QcErrorBoxProps> = ({
  label,
  ratio,
  detail,
  onRatioChange,
  onDetailChange,
  readOnly = false,
  detailPlaceholder = "Ghi chú câu lỗi (VD: C46: Sai đáp án)...",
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
    ? "border-rose-400 ring-2 ring-rose-100 dark:ring-rose-900/50 bg-rose-50/40 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200"
    : hasStrictRatio && errorCount > 0
    ? "border-rose-300 dark:border-rose-700 bg-rose-50/30 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300 focus-visible:ring-rose-300"
    : "border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus-visible:ring-blue-300";

  return (
    <div className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800 space-y-2 transition-colors">
      {/* Hàng tiêu đề gọn gàng 1 dòng */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <label className="text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-200 whitespace-nowrap">
            {label}
          </label>

          {validationError ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 whitespace-nowrap">
              {cleanRatio ? "Thiếu dạng 2/50" : "Chưa nhập số lỗi"}
            </span>
          ) : hasStrictRatio && errorCount > 0 ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-extrabold bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 whitespace-nowrap">
              {errorCount} lỗi
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 whitespace-nowrap">
              0 lỗi
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {headerAction}

          <Input
            type="text"
            inputMode="text"
            value={ratio}
            onChange={(e) => onRatioChange(e.target.value)}
            readOnly={readOnly}
            placeholder={readOnly ? "-" : "VD: 2/50"}
            aria-label={`Số lỗi ${label} (VD: 2/50)`}
            title="Nhập dạng Số lỗi / Tổng câu (VD: 2/50)"
            className={`w-24 sm:w-28 h-8 rounded-xl text-center font-extrabold text-xs tracking-wide transition-all placeholder:font-medium placeholder:text-slate-400 ${
              readOnly
                ? "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-default border-slate-200 dark:border-slate-700"
                : inputRingClass
            }`}
          />
        </div>
      </div>

      {/* Slot chèn link (nếu có) */}
      {topSlot}

      {/* Khung Nội dung lỗi bên dưới */}
      <Textarea
        value={detail}
        onChange={(e) => onDetailChange(e.target.value)}
        readOnly={readOnly}
        rows={dynamicRows}
        placeholder={detailPlaceholder}
        aria-label={`Nội dung chi tiết ${label}`}
        className={`text-xs sm:text-sm font-medium rounded-xl p-2.5 resize-y transition-all border-slate-200 dark:border-slate-700 focus-visible:ring-blue-300 ${
          readOnly
            ? "bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-default"
            : "bg-slate-50/40 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900"
        }`}
      />

      {/* Slot hiển thị danh sách Link đã trích xuất */}
      {bottomSlot}
    </div>
  );
};
