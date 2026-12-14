"use client";

import React from "react";
import { AiBillingPeriod, AiPaymentRecord } from "@/types";
import {
  ResolvedMemberPaymentRow,
  formatDueDateVi,
  formatVnd,
} from "@/lib/ai-fund";
import { Calendar, CheckCircle2, Mail } from "lucide-react";
import { AiAvatar, AiStatusBadge } from "../AiFundShared";

export interface MemberHistoryItem {
  periodId: string;
  monthLabel: string;
  packageName: string;
  amount: number;
  status: "PAID" | "PENDING" | "UNPAID" | "REJECTED";
  approvedAt: string;
  payment?: AiPaymentRecord;
}

interface AiMemberTeamAndHistoryProps {
  activePeriod: AiBillingPeriod;
  teamRows: ResolvedMemberPaymentRow[];
  teamHeadcount: { paid: number; total: number; percent: number };
  myHistory: MemberHistoryItem[];
  myPaidCount: number;
  currentUserName: string;
  onViewReceipt: (payment: AiPaymentRecord) => void;
}

export const AiMemberTeamAndHistory: React.FC<AiMemberTeamAndHistoryProps> = ({
  activePeriod,
  teamRows,
  teamHeadcount,
  myHistory,
  myPaidCount,
  currentUserName,
  onViewReceipt,
}) => {
  const meLower = currentUserName.trim().toLowerCase();

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {/* Khối 1: Danh sách đóng tiền toàn Team (ẩn vai trò, ẩn số tiền người khác) */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-bold text-[#0C4A6E] dark:text-slate-100">
            Danh sách đóng tiền Tháng {activePeriod.monthLabel}
          </h2>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
              Đã hoàn thành: {teamHeadcount.paid}/{teamHeadcount.total} thành viên
            </span>
            <div className="w-24 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden hidden sm:block">
              <div
                className="h-full rounded-full bg-[#0284C7] dark:bg-[#3B82F6] transition-all duration-500"
                style={{ width: `${teamHeadcount.percent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#172033] border-b border-slate-200/80 dark:border-slate-700/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Thành viên</th>
                <th className="py-2.5 px-3">Gói sử dụng</th>
                <th className="py-2.5 px-3 text-center">Trạng thái</th>
                <th className="py-2.5 px-4 text-right">Ngày xác nhận</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
              {teamRows.map((row) => {
                const isMe = row.memberName.trim().toLowerCase() === meLower;
                return (
                  <tr
                    key={row.memberName}
                    className={
                      isMe
                        ? "bg-[#F0F9FF] dark:bg-[#172554]/50 border-l-[3px] border-l-[#0284C7] dark:border-l-[#3B82F6]"
                        : "border-l-[3px] border-l-transparent"
                    }
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <AiAvatar name={row.memberName} active={isMe} size="sm" />
                        <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.memberName}
                          {isMe ? " - Bạn" : ""}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap">
                      {row.packageName}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <AiStatusBadge status={row.status} />
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-medium whitespace-nowrap">
                      {row.status === "PAID" ? (
                        <span className="text-slate-700 dark:text-slate-200 tabular-nums">
                          {row.payment?.approved_at || "Đã duyệt"}
                        </span>
                      ) : row.status === "PENDING" ? (
                        <span className="text-amber-600 dark:text-amber-400">Chờ Admin duyệt</span>
                      ) : isMe ? (
                        <span className="text-[#0284C7] dark:text-sky-400 font-semibold">
                          Chờ gửi ảnh
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Khối 2: Lịch sử đóng tiền của riêng tôi */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden flex-1">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-[#0C4A6E] dark:text-slate-100">
            Lịch sử đóng tiền của tôi
          </h2>
          {myHistory.length > 0 && (
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              Đã đóng {myPaidCount}/{myHistory.length} đợt
            </span>
          )}
        </div>

        {myHistory.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Chưa có lịch sử đóng quỹ nào của bạn.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-[#172033] border-b border-slate-200/80 dark:border-slate-700/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Tháng</th>
                  <th className="py-2.5 px-3">Gói AI</th>
                  <th className="py-2.5 px-3 text-right">Số tiền</th>
                  <th className="py-2.5 px-3 text-right">Ngày xác nhận</th>
                  <th className="py-2.5 px-3 text-center">Trạng thái</th>
                  <th className="py-2.5 px-4 text-right">Biên lai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {myHistory.map((item) => (
                  <tr key={item.periodId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      Tháng {item.monthLabel}
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {item.packageName}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                      {formatVnd(item.amount)}
                    </td>
                    <td className="py-3 px-3 text-right text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {item.approvedAt || "—"}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <AiStatusBadge
                        status={item.status}
                        labelOverride={item.status === "PAID" ? "Đã xác nhận" : undefined}
                      />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {item.payment?.drive_url ? (
                        <button
                          type="button"
                          onClick={() => item.payment && onViewReceipt(item.payment)}
                          className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          Xem biên lai
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Khối 3: Dải tóm tắt nhanh */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-400 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </span>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Đợt đã hoàn thành</span>
            <strong className="text-slate-900 dark:text-white tabular-nums">
              {myPaidCount}/{myHistory.length} tháng
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center flex-shrink-0">
            <Calendar className="w-4 h-4" />
          </span>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Hạn đóng kỳ này</span>
            <strong className="text-slate-900 dark:text-white tabular-nums">
              {activePeriod.dueDate ? formatDueDateVi(activePeriod.dueDate) : "Cuối tháng"}
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
            <Mail className="w-4 h-4" />
          </span>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Thông báo biên lai</span>
            <strong className="text-slate-900 dark:text-white">
              Tự động gửi Email khi Admin duyệt
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
};
