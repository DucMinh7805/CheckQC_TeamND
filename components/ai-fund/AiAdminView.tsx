"use client";

import React, { useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { postAppData } from "@/lib/api";
import {
  AI_DRIVE_FOLDER_URL,
  ResolvedMemberPaymentRow,
  buildTransferContent,
  computeEqualShare,
  formatTransferMonth,
  formatVnd,
  normalizeMonthCompareKey,
  resolvePeriodMemberRows,
} from "@/lib/ai-fund";
import { AiBankSettings, AiBillingPeriod, AiPackageConfig } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  BellRing,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Edit3,
  FolderOpen,
  Lock,
  QrCode,
  SlidersHorizontal,
  Trash2,
  Unlock,
} from "lucide-react";
import {
  AiAvatar,
  AiFundHeader,
  AiRoleBadge,
  AiStatusBadge,
} from "./AiFundShared";
import { AiPackageConfigModal } from "./AiPackageConfigModal";
import { AiBankConfigModal } from "./AiBankConfigModal";
import { AiCreatePeriodModal } from "./AiCreatePeriodModal";
import { AiReminderModal } from "./AiReminderModal";
import { AiQuickReviewPanel } from "./AiQuickReviewPanel";

export const AiAdminView: React.FC = () => {
  const {
    currentUser,
    listUsers,
    aiFund,
    aiPeriods,
    aiBankSettings,
    aiPackageConfig,
    saveConfigToServer,
    loadData,
    isLoading,
    logout,
    theme,
    toggleTheme,
  } = useApp();

  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "PAID" | "UNPAID">("ALL");
  const [selectedMemberName, setSelectedMemberName] = useState<string>("");
  const [mobileReviewOpen, setMobileReviewOpen] = useState<boolean>(false);

  const [isPackageModalOpen, setIsPackageModalOpen] = useState<boolean>(false);
  const [isBankModalOpen, setIsBankModalOpen] = useState<boolean>(false);
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState<boolean>(false);
  const [editingPeriod, setEditingPeriod] = useState<AiBillingPeriod | null>(null);
  const [isReminderOpen, setIsReminderOpen] = useState<boolean>(false);
  const [copiedStk, setCopiedStk] = useState<boolean>(false);

  const [toastMsg, setToastMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const notify = (type: "ok" | "err", text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 4000);
  };

  const activePeriod = useMemo(() => {
    const found = aiPeriods.find((p) => p.id === selectedPeriodId);
    return found || aiPeriods[0] || null;
  }, [aiPeriods, selectedPeriodId]);

  const memberRows = useMemo(
    () => resolvePeriodMemberRows(activePeriod, listUsers, aiFund.payments),
    [activePeriod, listUsers, aiFund.payments]
  );

  const counts = useMemo(() => {
    const pending = memberRows.filter((r) => r.status === "PENDING").length;
    const paid = memberRows.filter((r) => r.status === "PAID").length;
    const unpaidRows = memberRows.filter((r) => r.status === "UNPAID" || r.status === "REJECTED");
    return {
      all: memberRows.length,
      pending,
      paid,
      unpaid: unpaidRows.length,
      unpaidRows,
    };
  }, [memberRows]);

  const filteredRows = useMemo(() => {
    return memberRows.filter((r) => {
      if (statusFilter === "PENDING") return r.status === "PENDING";
      if (statusFilter === "PAID") return r.status === "PAID";
      if (statusFilter === "UNPAID") return r.status === "UNPAID" || r.status === "REJECTED";
      return true;
    });
  }, [memberRows, statusFilter]);

  // Selected row in Quick Review panel (auto-picks first PENDING row, or first filtered row)
  const selectedRow = useMemo(() => {
    if (memberRows.length === 0) return null;
    if (selectedMemberName) {
      const exact = memberRows.find(
        (r) => r.memberName.toLowerCase() === selectedMemberName.toLowerCase()
      );
      if (exact) return exact;
    }
    return (
      filteredRows.find((r) => r.status === "PENDING") ||
      filteredRows[0] ||
      memberRows.find((r) => r.status === "PENDING") ||
      memberRows[0] ||
      null
    );
  }, [memberRows, filteredRows, selectedMemberName]);

  const summary = useMemo(() => {
    const targetFromPeriod = memberRows.reduce((s, r) => s + r.amount, 0);
    const target =
      activePeriod?.packageCost && activePeriod.packageCost > 0
        ? activePeriod.packageCost
        : targetFromPeriod || aiPackageConfig?.monthlyCost || 0;
    const collected = memberRows
      .filter((r) => r.status === "PAID")
      .reduce((s, r) => s + r.amount, 0);
    const missing = Math.max(0, target - collected);
    const percent = target > 0 ? Math.min(100, Math.round((collected / target) * 100)) : 0;
    return { target, collected, missing, percent };
  }, [memberRows, activePeriod, aiPackageConfig]);

  // Historical matrix across up to 4 recent periods
  const historyMatrix = useMemo(() => {
    const periodsList = aiPeriods.slice(0, 4).reverse();
    const norm = (s: string) => String(s || "").trim().toLowerCase();

    const namesSeen = new Set<string>();
    const orderedMembers: { name: string; role: string }[] = [];
    const seedNames = [
      ...memberRows.map((r) => r.memberName),
      ...(aiPackageConfig?.members || []),
    ];
    seedNames.forEach((n) => {
      const k = norm(n);
      if (k && !namesSeen.has(k)) {
        namesSeen.add(k);
        const u = listUsers.find((user) => norm(user.name) === k);
        orderedMembers.push({ name: u?.name || n, role: u?.role || "WORKER" });
      }
    });

    const rows = orderedMembers.map((mem) => {
      const k = norm(mem.name);
      let totalPaid = 0;
      const cells = periodsList.map((period) => {
        const pRows = resolvePeriodMemberRows(period, listUsers, aiFund.payments);
        const match = pRows.find((r) => norm(r.memberName) === k);
        if (!match) return { periodId: period.id, status: "NONE" as const, amount: 0 };
        if (match.status === "PAID") totalPaid += match.amount;
        return { periodId: period.id, status: match.status, amount: match.amount };
      });
      return { name: mem.name, role: mem.role, cells, totalPaid };
    });

    return { periodsList, rows };
  }, [aiPeriods, memberRows, aiPackageConfig, listUsers, aiFund.payments]);

  // Handlers
  const handleSavePackageConfig = async (cfg: AiPackageConfig) => {
    const ok = await saveConfigToServer("ai_package_config", cfg);
    if (!ok) throw new Error("Không lưu được cấu hình gói AI lên Config.");

    // Sync Users Sheet col E (batch or fallback)
    const memberSet = new Set(cfg.members.map((m) => m.trim().toLowerCase()));
    try {
      await postAppData({
        action: "AI_SYNC_USERS_FLAGS",
        package_name: cfg.packageName,
        members: cfg.members,
      });
    } catch {
      // Fallback for older GAS if AI_SYNC_USERS_FLAGS is not deployed yet
      const changed = listUsers.filter(
        (u) => Boolean(u.ai_required) !== memberSet.has(u.name.trim().toLowerCase())
      );
      for (const u of changed) {
        await postAppData({
          action: "AI_TOGGLE_USER_FLAG",
          name: u.name,
          ai_required: memberSet.has(u.name.trim().toLowerCase()),
          ai_package: cfg.packageName,
        });
      }
    }

    // Sync Quy_AI Sources table
    await postAppData({
      action: "AI_SAVE_SOURCE",
      id: cfg.id || "SRC_PRIMARY",
      name: cfg.packageName,
      owner: cfg.owner,
      monthly_cost: cfg.monthlyCost,
      slots: cfg.members.length,
      renewal_date: cfg.renewalDay,
      status: "Đang dùng",
      note:
        cfg.splitMode === "EQUAL"
          ? `Chia đều (${formatVnd(computeEqualShare(cfg.monthlyCost, cfg.members.length))}/người)`
          : "Admin tự đặt từng người",
    });

    await loadData();
    notify("ok", `Đã lưu cấu hình gói ${cfg.packageName}!`);
  };

  const handleSaveBankSettings = async (settings: AiBankSettings) => {
    const ok = await saveConfigToServer("ai_bank_settings", settings);
    if (!ok) throw new Error("Không lưu được tài khoản nhận tiền!");
    notify("ok", "Đã cập nhật thông tin VietQR MB Bank!");
  };

  const handleSavePeriod = async (period: AiBillingPeriod) => {
    const existsIdx = aiPeriods.findIndex((p) => p.id === period.id);
    const nextPeriods =
      existsIdx >= 0
        ? aiPeriods.map((p) => (p.id === period.id ? period : p))
        : [period, ...aiPeriods];
    const ok = await saveConfigToServer("ai_periods", nextPeriods);
    if (!ok) throw new Error("Không lưu được đợt thu lên Google Sheet Config.");
    setSelectedPeriodId(period.id);
    notify("ok", `Đã lưu đợt thu Tháng ${period.monthLabel}!`);
  };

  const handleTogglePeriodStatus = async (period: AiBillingPeriod) => {
    const nextStatus: "OPEN" | "CLOSED" = period.status === "CLOSED" ? "OPEN" : "CLOSED";
    const nextPeriods = aiPeriods.map((p) =>
      p.id === period.id ? { ...p, status: nextStatus } : p
    );
    const ok = await saveConfigToServer("ai_periods", nextPeriods);
    if (ok) {
      notify(
        "ok",
        nextStatus === "CLOSED"
          ? `Đã chốt đợt Tháng ${period.monthLabel}.`
          : `Đã mở lại đợt Tháng ${period.monthLabel}.`
      );
    } else {
      notify("err", "Không thể cập nhật trạng thái đợt!");
    }
  };

  const handleDeletePeriod = async (period: AiBillingPeriod) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Xóa đợt thu "${period.monthLabel}" khỏi danh sách?`)
    ) {
      return;
    }
    const nextPeriods = aiPeriods.filter((p) => p.id !== period.id);
    const ok = await saveConfigToServer("ai_periods", nextPeriods);
    if (ok) {
      if (selectedPeriodId === period.id) setSelectedPeriodId(nextPeriods[0]?.id || "");
      notify("ok", `Đã xóa đợt Tháng ${period.monthLabel}.`);
    }
  };

  const handleApprovePayment = async (params: {
    row: ResolvedMemberPaymentRow;
    amount: number;
    note: string;
    sendReceipt: boolean;
  }) => {
    if (!activePeriod) return;
    await postAppData({
      action: "AI_APPROVE_PAYMENT",
      payment_id: params.row.payment?.id || "",
      month_label: activePeriod.monthLabel,
      member_name: params.row.memberName,
      member_email: params.row.memberEmail,
      package_name: params.row.packageName,
      amount: params.amount,
      approved_by: currentUser?.name || "Admin",
      drive_url: params.row.payment?.drive_url || "",
      note: params.note,
      send_receipt: params.sendReceipt,
    });
    await loadData();
    notify(
      "ok",
      `Đã xác nhận ${params.row.memberName} đã đóng${params.sendReceipt ? " & gửi biên lai" : ""}!`
    );
  };

  const handleRejectPayment = async (params: { row: ResolvedMemberPaymentRow; reason: string }) => {
    if (!activePeriod) return;
    await postAppData({
      action: "AI_REJECT_PAYMENT",
      payment_id: params.row.payment?.id || "",
      month_label: activePeriod.monthLabel,
      member_name: params.row.memberName,
      member_email: params.row.memberEmail,
      package_name: params.row.packageName,
      reason: params.reason,
      rejected_by: currentUser?.name || "Admin",
    });
    await loadData();
    notify("ok", `Đã từ chối bill của ${params.row.memberName}.`);
  };

  const handleResetPayment = async (row: ResolvedMemberPaymentRow) => {
    if (!activePeriod) return;
    await postAppData({
      action: "AI_DELETE_PAYMENT",
      payment_id: row.payment?.id || "",
      month_label: activePeriod.monthLabel,
      member_name: row.memberName,
      package_name: row.packageName,
    });
    await loadData();
    notify("ok", `Đã đặt lại chưa đóng cho ${row.memberName}.`);
  };

  const handleSendReminders = async (params: {
    recipients: ResolvedMemberPaymentRow[];
    customNote: string;
  }) => {
    if (!activePeriod) return;
    const portalUrl =
      aiBankSettings.portalUrl ||
      (typeof window !== "undefined" ? `${window.location.origin}/quy-ai` : "");
    const res = await postAppData({
      action: "AI_SEND_REMINDER",
      month_label: activePeriod.monthLabel,
      due_date: activePeriod.dueDate || "",
      bank_code: aiBankSettings.bankCode,
      bank_name: aiBankSettings.bankName,
      account_number: aiBankSettings.accountNumber,
      account_name: aiBankSettings.accountName,
      custom_note: params.customNote,
      portal_url: portalUrl,
      recipients: params.recipients.map((r) => ({
        name: r.memberName,
        email: r.memberEmail,
        amount: r.amount,
        package_name: r.packageName,
      })),
    });
    notify("ok", res?.message || `Đã gửi nhắc tới ${params.recipients.length} thành viên.`);
  };

  const copyStk = async () => {
    try {
      await navigator.clipboard.writeText(aiBankSettings.accountNumber);
      setCopiedStk(true);
      setTimeout(() => setCopiedStk(false), 1800);
    } catch {}
  };

  const selectMemberForReview = (name: string, openMobileSheet = false) => {
    setSelectedMemberName(name);
    if (openMobileSheet) setMobileReviewOpen(true);
  };

  const sampleTransferNote = `[Tên] - Tien AI ${formatTransferMonth(activePeriod?.monthLabel || "12/2026")}`;

  return (
    <div className="min-h-screen bg-[#EEF3F8] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors pb-10">
      <AiFundHeader
        isAdmin
        userName={currentUser?.name || "Admin"}
        userRole={currentUser?.role || "ADMIN"}
        theme={theme}
        toggleTheme={toggleTheme}
        onRefresh={() => loadData()}
        onLogout={logout}
        isLoading={isLoading}
        periods={aiPeriods}
        activePeriod={activePeriod}
        onSelectPeriod={(id) => {
          setSelectedPeriodId(id);
          setSelectedMemberName("");
        }}
        onCreatePeriod={() => {
          setEditingPeriod(null);
          setIsPeriodModalOpen(true);
        }}
      />

      {toastMsg && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl shadow-lg border text-[13px] font-semibold animate-in fade-in slide-in-from-bottom-3 ${
            toastMsg.type === "ok"
              ? "bg-[#0284C7] text-white border-sky-500"
              : "bg-rose-600 text-white border-rose-500"
          }`}
        >
          {toastMsg.text}
        </div>
      )}

      <main className="max-w-[1440px] mx-auto px-3 sm:px-6 pt-5 space-y-4">
        {/* TẦNG 1: 3 THẺ BENTO CÂN ĐỐI ĐỀU NHAU */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {/* Card 1: Tiến độ thu Quỹ AI */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 flex flex-col justify-between gap-3.5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                  Tiến độ thu Quỹ AI
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-[#0284C7] dark:text-sky-300 text-xs font-bold tabular-nums">
                  {summary.percent}%
                </span>
              </div>

              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-[24px] font-extrabold text-[#0C4A6E] dark:text-white tabular-nums tracking-tight">
                  {formatVnd(summary.collected)}
                </span>
                <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  / {formatVnd(summary.target)} ({counts.paid}/{counts.all} người)
                </span>
              </div>

              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0284C7] dark:bg-[#3B82F6] transition-all duration-500"
                  style={{ width: `${summary.percent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                  Còn thiếu:{" "}
                  <strong className="text-slate-800 dark:text-slate-100">
                    {formatVnd(summary.missing)}
                  </strong>
                </span>
                {activePeriod && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPeriod(activePeriod);
                        setIsPeriodModalOpen(true);
                      }}
                      title="Sửa đợt thu"
                      aria-label="Sửa đợt thu"
                      className="p-1 rounded-lg text-slate-400 hover:text-[#0284C7] hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePeriod(activePeriod)}
                      title="Xóa đợt thu"
                      aria-label="Xóa đợt thu"
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={!activePeriod || counts.unpaid === 0}
                onClick={() => setIsReminderOpen(true)}
                className="rounded-xl h-9 text-xs font-semibold border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 whitespace-nowrap"
              >
                <BellRing className="w-3.5 h-3.5 mr-1.5 text-amber-600 dark:text-amber-400" />
                Nhắc đóng ({counts.unpaid})
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!activePeriod}
                onClick={() => activePeriod && handleTogglePeriodStatus(activePeriod)}
                className="rounded-xl h-9 text-xs font-semibold border-sky-200 dark:border-sky-800 text-[#0369A1] dark:text-sky-300 bg-sky-50/50 dark:bg-sky-950/30 hover:bg-sky-50 whitespace-nowrap"
              >
                {activePeriod?.status === "CLOSED" ? (
                  <>
                    <Unlock className="w-3.5 h-3.5 mr-1.5" />
                    Mở lại đợt
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                    Chốt đợt
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Card 2: Gói AI & Nguồn mua */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-[14px] text-[#0C4A6E] dark:text-slate-100 truncate">
                  {aiPackageConfig ? `Gói AI ${aiPackageConfig.packageName}` : "Chưa có Gói AI"}
                </span>
                {aiPackageConfig && <AiStatusBadge status="ACTIVE" />}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsPackageModalOpen(true)}
                className="rounded-xl h-8 px-2.5 text-xs font-semibold border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 mr-1 text-[#0284C7] dark:text-sky-400" />
                Cấu hình
              </Button>
            </div>

            {aiPackageConfig ? (
              <div className="grid grid-cols-2 gap-2.5 flex-1">
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/70 dark:border-slate-700/70 flex flex-col justify-center">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Giá gói / tháng</span>
                  <span className="text-[14px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {formatVnd(aiPackageConfig.monthlyCost)}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/70 dark:border-slate-700/70 flex flex-col justify-center">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Chủ gói</span>
                  <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {aiPackageConfig.owner || "Admin"} ({aiPackageConfig.renewalDay || "Ngày 25"})
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/70 dark:border-slate-700/70 flex flex-col justify-center">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Người tham gia</span>
                  <span className="text-[13px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {aiPackageConfig.members.length} / {listUsers.length} nhân sự
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/70 dark:border-slate-700/70 flex flex-col justify-center">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Cách tính</span>
                  <span className="text-[13px] font-bold text-[#0369A1] dark:text-sky-300 truncate mt-0.5">
                    {aiPackageConfig.splitMode === "EQUAL"
                      ? `Chia đều (${formatVnd(
                          computeEqualShare(aiPackageConfig.monthlyCost, aiPackageConfig.members.length)
                        )})`
                      : "Tùy chỉnh từng người"}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-dashed border-slate-300 dark:border-slate-700 text-center gap-2">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Thiết lập gói mua để tự chia tiền &amp; chọn nhân sự đóng quỹ.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsPackageModalOpen(true)}
                  className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold h-8"
                >
                  Thiết lập Gói AI
                </Button>
              </div>
            )}
          </div>

          {/* Card 3: Tài khoản nhận tiền */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[14px] text-[#0C4A6E] dark:text-slate-100">
                Tài khoản nhận tiền
              </span>
              <span className="px-2.5 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-[#0284C7] dark:text-sky-300 text-xs font-bold whitespace-nowrap">
                {aiBankSettings.bankCode || "MB"} Bank
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/70 dark:border-slate-700/70 space-y-2.5 flex-1 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">STK</span>
                <button
                  type="button"
                  onClick={copyStk}
                  className="inline-flex items-center gap-1.5 font-bold text-[14px] text-slate-900 dark:text-white tabular-nums hover:text-[#0284C7] transition cursor-pointer"
                  title="Sao chép số tài khoản"
                >
                  <span>{aiBankSettings.accountNumber}</span>
                  {copiedStk ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">Nội dung</span>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {sampleTransferNote}
                </span>
              </div>
              {aiBankSettings.accountName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Chủ TK</span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {aiBankSettings.accountName}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsBankModalOpen(true)}
                className="rounded-xl h-9 text-xs font-semibold border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 mr-1.5 text-[#0284C7] dark:text-sky-400" />
                Sửa QR
              </Button>
              <a
                href={AI_DRIVE_FOLDER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-xl h-9 px-3 text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition whitespace-nowrap"
              >
                <FolderOpen className="w-3.5 h-3.5 mr-1.5 text-amber-600 dark:text-amber-400" />
                Thư mục bill
              </a>
            </div>
          </div>
        </section>

        {/* TẦNG 2: TRÁI (DANH SÁCH + LỊCH SỬ) | PHẢI (KHUNG XEM BILL & DUYỆT NHANH) */}
        <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-4 items-stretch">
          {/* Left column: Current period list + History matrix */}
          <div className="flex flex-col gap-4 min-w-0">
            {/* Danh sách đóng tiền đợt hiện tại */}
            <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-bold text-[#0C4A6E] dark:text-slate-100">
                    {activePeriod
                      ? `Danh sách đóng tiền Tháng ${activePeriod.monthLabel}`
                      : "Danh sách đóng tiền"}
                  </h2>
                  {activePeriod?.status === "CLOSED" && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                      <Lock className="w-3 h-3" /> Đã chốt
                    </span>
                  )}
                </div>

                {/* Filter pills */}
                <div className="flex items-center gap-1 flex-wrap bg-[#F8FAFC] dark:bg-[#172033] p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
                  {(
                    [
                      { id: "ALL", label: `Tất cả (${counts.all})` },
                      { id: "PENDING", label: `Chờ duyệt (${counts.pending})` },
                      { id: "PAID", label: `Đã đóng (${counts.paid})` },
                      { id: "UNPAID", label: `Chưa đóng (${counts.unpaid})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                        statusFilter === f.id
                          ? "bg-[#0F172A] dark:bg-[#3B82F6] text-white shadow-2xs"
                          : "text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {!activePeriod ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Chưa có đợt thu nào được mở.
                  </p>
                  <Button
                    type="button"
                    onClick={() => {
                      if (!aiPackageConfig) setIsPackageModalOpen(true);
                      else setIsPeriodModalOpen(true);
                    }}
                    className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold h-9 px-4"
                  >
                    {aiPackageConfig ? "+ Tạo đợt thu đầu tiên" : "Thiết lập Gói AI trước"}
                  </Button>
                </div>
              ) : filteredRows.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Không có thành viên nào ở mục lọc này.
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F8FAFC] dark:bg-[#172033] border-b border-slate-200/80 dark:border-slate-700/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 px-4">Thành viên</th>
                          <th className="py-2.5 px-3 text-right">Số tiền</th>
                          <th className="py-2.5 px-3">Nội dung chuyển khoản</th>
                          <th className="py-2.5 px-3 text-center">Trạng thái</th>
                          <th className="py-2.5 px-4 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                        {filteredRows.map((row) => {
                          const isSelected =
                            selectedRow?.memberName.toLowerCase() === row.memberName.toLowerCase();
                          const ckContent = buildTransferContent(
                            row.memberName,
                            activePeriod.monthLabel
                          );
                          return (
                            <tr
                              key={row.memberName}
                              onClick={() => selectMemberForReview(row.memberName)}
                              className={`cursor-pointer transition ${
                                isSelected
                                  ? "bg-[#F0F9FF] dark:bg-[#172554]/50 border-l-[3px] border-l-[#0284C7] dark:border-l-[#3B82F6]"
                                  : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40 border-l-[3px] border-l-transparent"
                              }`}
                            >
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2.5">
                                  <AiAvatar name={row.memberName} active={isSelected} size="sm" />
                                  <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                    {row.memberName}
                                  </span>
                                  <AiRoleBadge role={row.role} />
                                </div>
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                                {formatVnd(row.amount)}
                              </td>
                              <td className="py-3 px-3 text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
                                {ckContent}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <AiStatusBadge status={row.status} />
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {row.status === "PENDING" ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                                    Duyệt bill <ChevronRight className="w-3.5 h-3.5" />
                                  </span>
                                ) : row.status === "PAID" ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                                    Biên lai <ChevronRight className="w-3.5 h-3.5" />
                                  </span>
                                ) : (
                                  <div
                                    className="inline-flex items-center gap-1.5"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => selectMemberForReview(row.memberName, true)}
                                      className="px-2.5 py-1 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/50 text-[#0369A1] dark:text-sky-300 text-xs font-semibold hover:bg-sky-100 transition cursor-pointer"
                                    >
                                      Thu tiền
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setIsReminderOpen(true)}
                                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                    >
                                      Nhắc
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card List */}
                  <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRows.map((row) => {
                      const isSelected =
                        selectedRow?.memberName.toLowerCase() === row.memberName.toLowerCase();
                      return (
                        <button
                          key={row.memberName}
                          type="button"
                          onClick={() => selectMemberForReview(row.memberName, true)}
                          className={`w-full p-3.5 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                            isSelected ? "bg-[#F0F9FF] dark:bg-[#172554]/50" : "bg-white dark:bg-[#111827]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AiAvatar name={row.memberName} active={isSelected} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                  {row.memberName}
                                </span>
                                <AiRoleBadge role={row.role} />
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {buildTransferContent(row.memberName, activePeriod.monthLabel)}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 flex-shrink-0">
                            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                              {formatVnd(row.amount)}
                            </span>
                            <AiStatusBadge status={row.status} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Lịch sử đóng tiền theo tháng */}
            {historyMatrix.periodsList.length > 0 && (
              <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden flex-1">
                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-bold text-[#0C4A6E] dark:text-slate-100">
                    Lịch sử đóng tiền theo tháng
                  </h2>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {historyMatrix.periodsList.length} đợt gần nhất
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8FAFC] dark:bg-[#172033] border-b border-slate-200/80 dark:border-slate-700/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-4">Thành viên</th>
                        {historyMatrix.periodsList.map((p) => (
                          <th key={p.id} className="py-2.5 px-3 text-center whitespace-nowrap">
                            T{normalizeMonthCompareKey(p.monthLabel)}
                          </th>
                        ))}
                        <th className="py-2.5 px-4 text-right whitespace-nowrap">Tổng đã đóng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                      {historyMatrix.rows.map((r) => (
                        <tr key={r.name} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {r.name} ({formatRoleShort(r.role)})
                          </td>
                          {r.cells.map((cell) => (
                            <td key={cell.periodId} className="py-2.5 px-3 text-center whitespace-nowrap tabular-nums">
                              {cell.status === "PAID" ? (
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  {formatVnd(cell.amount)}
                                </span>
                              ) : cell.status === "PENDING" ? (
                                <span className="font-semibold text-amber-600 dark:text-amber-400">
                                  Chờ duyệt
                                </span>
                              ) : cell.status === "UNPAID" || cell.status === "REJECTED" ? (
                                <span className="text-slate-400 dark:text-slate-500">Chưa đóng</span>
                              ) : (
                                <span className="text-slate-300 dark:text-slate-600">—</span>
                              )}
                            </td>
                          ))}
                          <td className="py-2.5 px-4 text-right font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                            {formatVnd(r.totalPaid)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Right column: Khung Xem Bill & Duyệt Nhanh (Desktop xl+) */}
          <aside className="hidden xl:flex flex-col">
            <AiQuickReviewPanel
              row={selectedRow}
              monthLabel={activePeriod?.monthLabel || ""}
              bankSettings={aiBankSettings}
              onApprove={handleApprovePayment}
              onReject={handleRejectPayment}
              onResetToUnpaid={handleResetPayment}
            />
          </aside>
        </section>
      </main>

      {/* Mobile / Tablet Quick Review Drawer Dialog (<xl) */}
      <Dialog open={mobileReviewOpen} onOpenChange={setMobileReviewOpen}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-md max-h-[92vh] overflow-y-auto p-0 bg-transparent border-none shadow-none xl:hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>Xem bill &amp; duyệt nhanh</DialogTitle>
          </DialogHeader>
          <AiQuickReviewPanel
            row={selectedRow}
            monthLabel={activePeriod?.monthLabel || ""}
            bankSettings={aiBankSettings}
            onApprove={async (p) => {
              await handleApprovePayment(p);
              setMobileReviewOpen(false);
            }}
            onReject={async (p) => {
              await handleRejectPayment(p);
              setMobileReviewOpen(false);
            }}
            onResetToUnpaid={async (r) => {
              await handleResetPayment(r);
              setMobileReviewOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Modals */}
      <AiPackageConfigModal
        open={isPackageModalOpen}
        onOpenChange={setIsPackageModalOpen}
        users={listUsers}
        initialConfig={aiPackageConfig}
        onSave={handleSavePackageConfig}
      />

      <AiBankConfigModal
        open={isBankModalOpen}
        onOpenChange={setIsBankModalOpen}
        initialSettings={aiBankSettings}
        onSave={handleSaveBankSettings}
      />

      <AiCreatePeriodModal
        open={isPeriodModalOpen}
        onOpenChange={(v) => {
          setIsPeriodModalOpen(v);
          if (!v) setEditingPeriod(null);
        }}
        users={listUsers}
        packageConfig={aiPackageConfig}
        editingPeriod={editingPeriod}
        onSave={handleSavePeriod}
        onOpenPackageConfig={() => setIsPackageModalOpen(true)}
      />

      <AiReminderModal
        open={isReminderOpen}
        onOpenChange={setIsReminderOpen}
        unpaidRows={counts.unpaidRows}
        monthLabel={activePeriod?.monthLabel || ""}
        dueDate={activePeriod?.dueDate}
        bankSettings={aiBankSettings}
        onSendReminders={handleSendReminders}
      />
    </div>
  );
};

function formatRoleShort(role?: string): string {
  const up = String(role || "").toUpperCase();
  if (up === "ADMIN") return "Admin";
  if (up === "QC") return "QC";
  return "ND";
}
