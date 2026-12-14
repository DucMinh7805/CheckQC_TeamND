"use client";

import React from "react";
import { AiBillingPeriod } from "@/types";
import { BookOpenCheck, Check, Copy } from "lucide-react";
import { AiDeadlineCalendarCard } from "../AiDeadlineCalendarCard";

interface AiMemberRightRailProps {
  activePeriod: AiBillingPeriod;
  renewalDay?: string;
  isPaid: boolean;
  transferContent: string;
  copiedField: string;
  onCopy: (key: string, value: string) => void;
}

export const AiMemberRightRail: React.FC<AiMemberRightRailProps> = ({
  activePeriod,
  renewalDay,
  isPaid,
  transferContent,
  copiedField,
  onCopy,
}) => {
  return (
    <aside className="lg:col-span-2 2xl:col-span-1 grid grid-cols-1 md:grid-cols-2 2xl:flex 2xl:flex-col gap-4 min-w-0">
      <AiDeadlineCalendarCard
        monthLabel={activePeriod.monthLabel}
        dueDate={activePeriod.dueDate}
        renewalDay={renewalDay}
        isPaid={isPaid}
        isPeriodClosed={activePeriod.status === "CLOSED"}
        note={activePeriod.note}
      />

      {/* Bảng hướng dẫn nhanh */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 flex flex-col justify-between gap-3 flex-1">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-[13px] font-bold text-[#0C4A6E] dark:text-sky-200 flex items-center gap-1.5">
              <BookOpenCheck className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
              <span>Hướng dẫn nhanh (3 bước)</span>
            </h3>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/70">
              Tự động hóa
            </span>
          </div>

          <ol className="space-y-2.5 text-xs">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-lg bg-[#0284C7] dark:bg-[#3B82F6] text-white text-[11px] font-extrabold flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                1
              </span>
              <div className="min-w-0">
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  Quét VietQR hoặc copy STK
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Mã QR đã điền sẵn số tiền kỳ của bạn và nội dung CK chuẩn.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-lg bg-sky-100 dark:bg-sky-950 text-[#0284C7] dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[11px] font-extrabold flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                2
              </span>
              <div className="min-w-0">
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  Tải hoặc dán ảnh bill lên Drive
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Ảnh được lưu tự động vào thư mục Drive Tháng {activePeriod.monthLabel} và chuyển sang trạng thái Chờ duyệt.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-extrabold flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                3
              </span>
              <div className="min-w-0">
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  Nhận biên lai qua Email
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Sau khi Admin xác nhận, hệ thống tự động gửi mail biên lai cho bạn.
                </p>
              </div>
            </li>
          </ol>
        </div>

        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800">
          <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                Cú pháp CK của bạn
              </span>
              <span className="text-xs font-bold text-[#0C4A6E] dark:text-sky-200 truncate block">
                {transferContent}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onCopy("guide-content", transferContent)}
              className="h-7 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 text-[11px] font-semibold text-[#0284C7] dark:text-sky-300 inline-flex items-center gap-1 flex-shrink-0 transition cursor-pointer"
            >
              {copiedField === "guide-content" ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span>Đã chép</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
