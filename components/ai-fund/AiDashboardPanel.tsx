"use client";

import React, { useMemo } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import { CheckCircle2, Clock, ExternalLink, TrendingUp, Wallet, AlertCircle } from "lucide-react";
import { AiBillingPeriod, AiPaymentRecord, AiSourceItem, User } from "@/types";
import { formatVnd, resolvePeriodMemberRows } from "@/lib/ai-fund";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface AiDashboardPanelProps {
  periods: AiBillingPeriod[];
  activePeriod: AiBillingPeriod | null;
  users: User[];
  payments: AiPaymentRecord[];
  sources: AiSourceItem[];
}

export const AiDashboardPanel: React.FC<AiDashboardPanelProps> = ({
  periods,
  activePeriod,
  users,
  payments,
  sources,
}) => {
  const activeRows = useMemo(
    () => resolvePeriodMemberRows(activePeriod, users, payments),
    [activePeriod, users, payments]
  );

  const totalSourceCost = useMemo(
    () =>
      sources
        .filter((s) => String(s.status || "").toLowerCase() !== "tạm dừng")
        .reduce((acc, s) => acc + (Number(s.monthly_cost) || 0), 0),
    [sources]
  );

  const currentStats = useMemo(() => {
    const expected = activeRows.reduce((s, r) => s + r.amount, 0);
    const collected = activeRows
      .filter((r) => r.status === "PAID")
      .reduce((s, r) => s + r.amount, 0);
    const pending = activeRows
      .filter((r) => r.status === "PENDING")
      .reduce((s, r) => s + r.amount, 0);
    const unpaid = Math.max(0, expected - collected - pending);
    const paidCount = activeRows.filter((r) => r.status === "PAID").length;
    const balance = collected - totalSourceCost;
    return { expected, collected, pending, unpaid, paidCount, total: activeRows.length, balance };
  }, [activeRows, totalSourceCost]);

  const allTimeCollected = useMemo(
    () =>
      payments
        .filter((p) => String(p.status).toUpperCase() === "PAID")
        .reduce((s, p) => s + (Number(p.amount) || 0), 0),
    [payments]
  );

  const chartData = useMemo(() => {
    const orderedPeriods = [...periods].reverse();
    const labels = orderedPeriods.map((p) => `Đợt ${p.monthLabel}`);
    const expectedData: number[] = [];
    const collectedData: number[] = [];
    const costData: number[] = [];

    orderedPeriods.forEach((p) => {
      const rows = resolvePeriodMemberRows(p, users, payments);
      expectedData.push(rows.reduce((s, r) => s + r.amount, 0));
      collectedData.push(rows.filter((r) => r.status === "PAID").reduce((s, r) => s + r.amount, 0));
      costData.push(totalSourceCost);
    });

    return {
      labels,
      datasets: [
        {
          label: "Đã thu thực tế (đ)",
          data: collectedData,
          backgroundColor: "#0d9488",
          borderRadius: 8,
        },
        {
          label: "Mục tiêu cần thu (đ)",
          data: expectedData,
          backgroundColor: "#cbd5e1",
          borderRadius: 8,
        },
        {
          label: "Chi phí Nguồn mua (đ)",
          data: costData,
          backgroundColor: "#f59e0b",
          borderRadius: 8,
        },
      ],
    };
  }, [periods, users, payments, totalSourceCost]);

  const matrixMembers = useMemo(() => {
    const names = new Set<string>();
    users.filter((u) => u.ai_required).forEach((u) => names.add(u.name));
    periods.forEach((p) => (p.members || []).forEach((m) => names.add(m)));
    payments.forEach((p) => names.add(p.member_name));
    return Array.from(names).filter(Boolean);
  }, [users, periods, payments]);

  const matrixLookup = useMemo(() => {
    const map = new Map<string, Map<string, ReturnType<typeof resolvePeriodMemberRows>[number]>>();
    periods.forEach((p) => {
      const inner = new Map<string, ReturnType<typeof resolvePeriodMemberRows>[number]>();
      resolvePeriodMemberRows(p, users, payments).forEach((r) => {
        inner.set(r.memberName.trim().toLowerCase(), r);
      });
      map.set(p.id, inner);
    });
    return map;
  }, [periods, users, payments]);

  return (
    <div className="space-y-5">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Đã thu {activePeriod ? `tháng ${activePeriod.monthLabel}` : ""}</span>
            <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-2.5 tabular-nums">
            {formatVnd(currentStats.collected)}
          </p>
          <p className="text-xs font-medium text-slate-500 mt-1 tabular-nums">
            {currentStats.paidCount}/{currentStats.total} thành viên · Mục tiêu {formatVnd(currentStats.expected)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Còn thiếu</span>
            <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600">
              <AlertCircle className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-amber-700 dark:text-amber-400 mt-2.5 tabular-nums">
            {formatVnd(currentStats.unpaid)}
          </p>
          <p className="text-xs font-medium text-slate-500 mt-1 tabular-nums">
            Chờ duyệt: <span className="font-semibold text-blue-600 dark:text-blue-400">{formatVnd(currentStats.pending)}</span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Chi nguồn / tháng</span>
            <span className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2.5 tabular-nums">
            {formatVnd(totalSourceCost)}
          </p>
          <p className="text-xs font-medium text-slate-500 mt-1 tabular-nums">
            Cân đối:{" "}
            <span className={`font-semibold ${currentStats.balance >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
              {currentStats.balance >= 0 ? "+" : ""}
              {formatVnd(currentStats.balance)}
            </span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tổng quỹ lũy kế</span>
            <span className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-teal-700 dark:text-teal-400 mt-2.5 tabular-nums">
            {formatVnd(allTimeCollected)}
          </p>
          <p className="text-xs font-medium text-slate-500 mt-1 tabular-nums">
            {periods.length} đợt thu · {payments.filter((p) => p.status === "PAID").length} lượt duyệt
          </p>
        </div>
      </div>

      {/* Chart */}
      {periods.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-[22px] p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <h3 className="text-[15px] font-bold text-slate-900 dark:text-white mb-4">
            Biểu đồ thu tiền theo đợt
          </h3>
          <div className="h-64">
            <Bar
              data={chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: "bottom" },
                },
                scales: {
                  y: { beginAtZero: true },
                },
              }}
            />
          </div>
        </div>
      )}

      {/* Matrix Thành viên × Đợt thu */}
      <div className="bg-white dark:bg-slate-900 rounded-[22px] p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
            Đối soát theo đợt
          </h3>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            {matrixMembers.length} thành viên
          </span>
        </div>

        {periods.length === 0 ? (
          <p className="text-[13px] text-slate-400 py-8 text-center">
            Chưa có đợt thu nào.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50">
                  <th className="text-left px-3 py-2.5 font-semibold text-xs text-slate-600 dark:text-slate-300 sticky left-0 bg-slate-50 dark:bg-slate-800">
                    Thành viên
                  </th>
                  {periods.map((p) => (
                    <th key={p.id} className="text-center px-3 py-2.5 font-semibold text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {p.monthLabel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixMembers.map((mName) => (
                  <tr key={mName} className="border-b border-slate-100 dark:border-slate-800/70 hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-3 font-semibold text-slate-900 dark:text-white sticky left-0 bg-white dark:bg-slate-900 whitespace-nowrap">
                      {mName}
                    </td>
                    {periods.map((p) => {
                      const row = matrixLookup.get(p.id)?.get(mName.trim().toLowerCase());
                      if (!row) {
                        return (
                          <td key={p.id} className="px-3 py-3 text-center text-slate-400">
                            —
                          </td>
                        );
                      }
                      return (
                        <td key={p.id} className="px-3 py-3 text-center whitespace-nowrap text-xs">
                          {row.status === "PAID" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Đã đóng
                              {row.payment?.drive_url && (
                                <a href={row.payment.drive_url} target="_blank" rel="noopener noreferrer" title="Xem ảnh Drive">
                                  <ExternalLink className="w-3 h-3 ml-0.5" />
                                </a>
                              )}
                            </span>
                          ) : row.status === "PENDING" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold">
                              <Clock className="w-3.5 h-3.5" />
                              Chờ duyệt
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-semibold">
                              Chưa đóng
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
