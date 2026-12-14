"use client";

import React, { useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { postAppData } from "@/lib/api";
import {
  ResolvedMemberPaymentRow,
  compressImageToBase64,
  computeEqualShare,
  formatVnd,
  normalizeMonthCompareKey,
  normalizeVietQrBankCode,
  resolvePackageMemberAmounts,
  resolvePeriodMemberRows,
} from "@/lib/ai-fund";
import {
  AiAutoReminderSchedule,
  AiBankSettings,
  AiBillingPeriod,
  AiPackageConfig,
} from "@/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertTriangle, BellRing, Loader2, QrCode, RefreshCw } from "lucide-react";
import { AiFundHeader } from "./AiFundShared";
import { AiPackageConfigModal } from "./AiPackageConfigModal";
import { AiBankConfigModal } from "./AiBankConfigModal";
import { AiCreatePeriodModal } from "./AiCreatePeriodModal";
import { AiReminderModal } from "./AiReminderModal";
import { AiAutoReminderModal } from "./AiAutoReminderModal";
import { AiQuickReviewPanel } from "./AiQuickReviewPanel";
import { AiAdminOverviewSection } from "./admin/AiAdminOverviewSection";
import { AiAdminMemberTable, AiMemberStatusFilter } from "./admin/AiAdminMemberTable";
import { AiAdminUtilitiesRow } from "./admin/AiAdminUtilitiesRow";
import { AiAdminQrUploadModal } from "./admin/AiAdminQrUploadModal";

export const AiAdminView: React.FC = () => {
  const {
    currentUser,
    listUsers,
    appConfig,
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
  const [statusFilter, setStatusFilter] = useState<AiMemberStatusFilter>("ALL");
  const [selectedMemberName, setSelectedMemberName] = useState<string>("");
  const [mobileReviewOpen, setMobileReviewOpen] = useState<boolean>(false);

  const [isPackageModalOpen, setIsPackageModalOpen] = useState<boolean>(false);
  const [isBankModalOpen, setIsBankModalOpen] = useState<boolean>(false);
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState<boolean>(false);
  const [editingPeriod, setEditingPeriod] = useState<AiBillingPeriod | null>(null);
  const [isReminderOpen, setIsReminderOpen] = useState<boolean>(false);
  const [isAutoReminderOpen, setIsAutoReminderOpen] = useState<boolean>(false);

  const [isQrModalOpen, setIsQrModalOpen] = useState<boolean>(false);
  const [qrMemberName, setQrMemberName] = useState<string>("");
  const [adminProofPreview, setAdminProofPreview] = useState<string>("");
  const [adminProofBase64, setAdminProofBase64] = useState<string>("");
  const [adminProofMime, setAdminProofMime] = useState<string>("image/jpeg");
  const [adminProofNote, setAdminProofNote] = useState<string>("");
  const [isSubmittingAdminProof, setIsSubmittingAdminProof] = useState<boolean>(false);

  const [isSyncingPeriod, setIsSyncingPeriod] = useState<boolean>(false);
  const [copiedStk, setCopiedStk] = useState<boolean>(false);

  const [toastMsg, setToastMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const notify = (type: "ok" | "err", text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 4000);
  };

  const autoReminder = useMemo<AiAutoReminderSchedule | null>(() => {
    if (appConfig?.ai_auto_reminder && typeof appConfig.ai_auto_reminder === "object") {
      return appConfig.ai_auto_reminder;
    }
    return null;
  }, [appConfig]);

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
    return { all: memberRows.length, pending, paid, unpaid: unpaidRows.length, unpaidRows };
  }, [memberRows]);

  const filteredRows = useMemo(() => {
    return memberRows.filter((r) => {
      if (statusFilter === "PENDING") return r.status === "PENDING";
      if (statusFilter === "PAID") return r.status === "PAID";
      if (statusFilter === "UNPAID") return r.status === "UNPAID" || r.status === "REJECTED";
      return true;
    });
  }, [memberRows, statusFilter]);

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
    const packageCost =
      activePeriod?.packageCost && activePeriod.packageCost > 0
        ? activePeriod.packageCost
        : aiPackageConfig?.monthlyCost || 0;
    const target = targetFromPeriod > 0 ? targetFromPeriod : packageCost;
    const collected = memberRows
      .filter((r) => r.status === "PAID")
      .reduce((s, r) => s + r.amount, 0);
    const missing = Math.max(0, target - collected);
    const percent = target > 0 ? Math.min(100, Math.round((collected / target) * 100)) : 0;
    return { target, packageCost, collected, missing, percent };
  }, [memberRows, activePeriod, aiPackageConfig]);

  const myAdminRow = useMemo(() => {
    if (!currentUser) return null;
    const myName = currentUser.name.trim().toLowerCase();
    return memberRows.find((r) => r.memberName.trim().toLowerCase() === myName) || null;
  }, [memberRows, currentUser]);

  const isActivePeriodOutOfSync = useMemo(() => {
    if (!activePeriod || activePeriod.status === "CLOSED" || !aiPackageConfig) return false;
    const expectedAmounts = resolvePackageMemberAmounts(aiPackageConfig);
    if (Number(activePeriod.packageCost || 0) !== Number(aiPackageConfig.monthlyCost || 0)) return true;
    if ((activePeriod.splitMode || "EQUAL") !== aiPackageConfig.splitMode) return true;
    if ((activePeriod.defaultPackage || "") !== aiPackageConfig.packageName) return true;
    const pMembers = (activePeriod.members || []).map((m) => m.trim().toLowerCase()).sort();
    const cMembers = (aiPackageConfig.members || []).map((m) => m.trim().toLowerCase()).sort();
    if (pMembers.length !== cMembers.length || pMembers.some((m, idx) => m !== cMembers[idx])) return true;
    return Object.entries(expectedAmounts).some(([name, amt]) => {
      const curr = activePeriod.memberAmounts?.[name] ?? activePeriod.defaultAmount ?? 0;
      return Number(curr) !== Number(amt);
    });
  }, [activePeriod, aiPackageConfig]);

  const missingEmailMembers = useMemo(
    () => memberRows.filter((r) => !String(r.memberEmail || "").trim()),
    [memberRows]
  );

  const recentActivities = useMemo(() => {
    if (!activePeriod) return [];
    const key = normalizeMonthCompareKey(activePeriod.monthLabel);
    return aiFund.payments
      .filter((p) => normalizeMonthCompareKey(p.month_label) === key)
      .slice()
      .reverse()
      .slice(0, 5);
  }, [activePeriod, aiFund.payments]);

  const buildSyncedPeriodsList = (cfg: AiPackageConfig, periodsList: AiBillingPeriod[]) => {
    const nextMemberAmounts = resolvePackageMemberAmounts(cfg);
    const equalAmt = computeEqualShare(cfg.monthlyCost, cfg.members.length);
    return periodsList.map((period) => {
      if (period.status === "CLOSED") return period;
      return {
        ...period,
        defaultPackage: cfg.packageName,
        packageCost: cfg.monthlyCost,
        splitMode: cfg.splitMode,
        members: cfg.members,
        memberAmounts: nextMemberAmounts,
        defaultAmount: cfg.splitMode === "EQUAL" ? equalAmt : 0,
      };
    });
  };

  const handleExportPeriodCsv = () => {
    if (!activePeriod) return;
    const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = ["Thành viên", "Vai trò", "Gói AI", "Số tiền (VND)", "Trạng thái", "Ngày duyệt", "Email"];
    const lines = [
      headers.map(esc).join(","),
      ...memberRows.map((r) =>
        [
          r.memberName,
          r.role,
          r.packageName,
          r.amount,
          r.status === "PAID" ? "Đã đóng" : r.status === "PENDING" ? "Chờ duyệt" : r.status === "REJECTED" ? "Từ chối" : "Chưa đóng",
          r.payment?.approved_at || "",
          r.memberEmail || "",
        ]
          .map(esc)
          .join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `quy-ai-T${normalizeMonthCompareKey(activePeriod.monthLabel).replace("/", "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify("ok", `Đã xuất file CSV đợt Tháng ${activePeriod.monthLabel}.`);
  };

  // Config & Period Handlers
  const handleSavePackageConfig = async (cfg: AiPackageConfig) => {
    const ok = await saveConfigToServer("ai_package_config", cfg);
    if (!ok) throw new Error("Không lưu được cấu hình gói AI lên Config.");
    const memberSet = new Set(cfg.members.map((m) => m.trim().toLowerCase()));
    try {
      await postAppData({ action: "AI_SYNC_USERS_FLAGS", package_name: cfg.packageName, members: cfg.members });
    } catch {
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
    if (aiPeriods.some((p) => p.status !== "CLOSED")) {
      await saveConfigToServer("ai_periods", buildSyncedPeriodsList(cfg, aiPeriods));
    }
    await loadData();
    notify("ok", `Đã lưu cấu hình gói ${cfg.packageName} & đồng bộ đợt thu!`);
  };

  const handleManualSyncPeriod = async () => {
    if (!aiPackageConfig || aiPeriods.length === 0) return;
    setIsSyncingPeriod(true);
    try {
      const ok = await saveConfigToServer("ai_periods", buildSyncedPeriodsList(aiPackageConfig, aiPeriods));
      if (ok) {
        await loadData();
        notify("ok", `Đã đồng bộ giá gói ${formatVnd(aiPackageConfig.monthlyCost)} vào đợt thu!`);
      } else notify("err", "Không thể đồng bộ đợt thu lên máy chủ.");
    } finally {
      setIsSyncingPeriod(false);
    }
  };

  const handleSaveBankSettings = async (settings: AiBankSettings) => {
    const ok = await saveConfigToServer("ai_bank_settings", settings);
    if (!ok) throw new Error("Không lưu được tài khoản nhận tiền!");
    notify("ok", "Đã cập nhật thông tin nhận tiền & VietQR!");
  };

  const handleSavePeriod = async (period: AiBillingPeriod) => {
    const existsIdx = aiPeriods.findIndex((p) => p.id === period.id);
    const nextPeriods =
      existsIdx >= 0 ? aiPeriods.map((p) => (p.id === period.id ? period : p)) : [period, ...aiPeriods];
    const ok = await saveConfigToServer("ai_periods", nextPeriods);
    if (!ok) throw new Error("Không lưu được đợt thu lên Google Sheet Config.");
    setSelectedPeriodId(period.id);
    notify("ok", `Đã lưu đợt thu Tháng ${period.monthLabel}!`);
  };

  const handleTogglePeriodStatus = async (period: AiBillingPeriod) => {
    const nextStatus: "OPEN" | "CLOSED" = period.status === "CLOSED" ? "OPEN" : "CLOSED";
    const ok = await saveConfigToServer(
      "ai_periods",
      aiPeriods.map((p) => (p.id === period.id ? { ...p, status: nextStatus } : p))
    );
    notify(
      ok ? "ok" : "err",
      ok
        ? nextStatus === "CLOSED"
          ? `Đã chốt đợt Tháng ${period.monthLabel}.`
          : `Đã mở lại đợt Tháng ${period.monthLabel}.`
        : "Không thể cập nhật trạng thái đợt!"
    );
  };

  const handleDeletePeriod = async (period: AiBillingPeriod) => {
    if (typeof window !== "undefined" && !window.confirm(`Xóa đợt thu "${period.monthLabel}"?`)) return;
    const nextPeriods = aiPeriods.filter((p) => p.id !== period.id);
    const ok = await saveConfigToServer("ai_periods", nextPeriods);
    if (ok) {
      if (selectedPeriodId === period.id) setSelectedPeriodId(nextPeriods[0]?.id || "");
      notify("ok", `Đã xóa đợt Tháng ${period.monthLabel}.`);
    }
  };

  const handleSaveAutoReminder = async (nextSchedule: AiAutoReminderSchedule) => {
    const ok = await saveConfigToServer("ai_auto_reminder", nextSchedule);
    if (!ok) throw new Error("Không lưu được lịch nhắc tự động lên Config.");
    try {
      await postAppData({ action: "AI_SETUP_REMINDER_TRIGGER" });
    } catch {}
    await loadData();
    notify(
      "ok",
      nextSchedule.enabled
        ? `Đã đặt lịch nhắc tự động ngày ${nextSchedule.scheduledDate}!`
        : "Đã tạm tắt lịch nhắc tự động."
    );
  };

  const handleRunAutoReminderNow = async () => {
    const res = await postAppData({ action: "AI_RUN_AUTO_REMINDER_CHECK", force: true });
    await loadData();
    notify("ok", res?.message || "Đã chạy kiểm tra và gửi nhắc theo lịch tự động!");
  };

  // Payment & Proof Handlers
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
    notify("ok", `Đã xác nhận ${params.row.memberName} đã đóng${params.sendReceipt ? " & gửi biên lai" : ""}!`);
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

  const handleSendReminders = async (params: { recipients: ResolvedMemberPaymentRow[]; customNote: string }) => {
    if (!activePeriod) return;
    const portalUrl =
      aiBankSettings.portalUrl ||
      (typeof window !== "undefined" ? `${window.location.origin}/quy-ai` : "");
    const rawBank = normalizeVietQrBankCode(aiBankSettings.bankCode);
    const res = await postAppData({
      action: "AI_SEND_REMINDER",
      month_label: activePeriod.monthLabel,
      due_date: activePeriod.dueDate || "",
      bank_code: rawBank === "MOMO" ? "971025" : rawBank,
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

  const openQrDialogFor = (memberName?: string) => {
    setQrMemberName(memberName || myAdminRow?.memberName || memberRows[0]?.memberName || "");
    setAdminProofPreview("");
    setAdminProofBase64("");
    setAdminProofNote("");
    setIsQrModalOpen(true);
  };

  const handlePickAdminProof = async (file: File | undefined | null) => {
    if (!file) return;
    try {
      const compressed = await compressImageToBase64(file);
      setAdminProofPreview(compressed.previewUrl);
      setAdminProofBase64(compressed.base64);
      setAdminProofMime(compressed.mimeType);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Không thể xử lý ảnh.");
    }
  };

  const handleSubmitAdminProof = async (targetRow: ResolvedMemberPaymentRow) => {
    if (!activePeriod || !adminProofBase64) return;
    setIsSubmittingAdminProof(true);
    try {
      const res = await postAppData({
        action: "AI_SUBMIT_PROOF",
        payment_id: targetRow.payment?.id || "",
        month_label: activePeriod.monthLabel,
        member_name: targetRow.memberName,
        member_email: targetRow.memberEmail,
        package_name: targetRow.packageName,
        amount: targetRow.amount,
        note: adminProofNote.trim(),
        mime_type: adminProofMime,
        base64_data: adminProofBase64,
        notify_admin: false,
      });
      await loadData();
      setAdminProofPreview("");
      setAdminProofBase64("");
      setAdminProofNote("");
      setSelectedMemberName(targetRow.memberName);
      setIsQrModalOpen(false);
      notify("ok", res?.message || `Đã lưu minh chứng của ${targetRow.memberName} lên Drive!`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Không thể tải minh chứng lên Drive.");
    } finally {
      setIsSubmittingAdminProof(false);
    }
  };

  const selectMemberForReview = (name: string, openMobileSheet = false) => {
    setSelectedMemberName(name);
    if (openMobileSheet) setMobileReviewOpen(true);
  };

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

      <main className="max-w-[1780px] mx-auto px-2.5 sm:px-6 lg:px-8 pt-3.5 sm:pt-5 space-y-5">
        {(isActivePeriodOutOfSync ||
          counts.pending > 0 ||
          (myAdminRow && myAdminRow.status !== "PAID" && activePeriod?.status !== "CLOSED")) && (
          <section className="space-y-2">
            {isActivePeriodOutOfSync && aiPackageConfig && activePeriod && (
              <div className="p-3 sm:p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center flex-shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </span>
                  <div className="text-xs min-w-0">
                    <p className="font-bold text-amber-900 dark:text-amber-200">
                      Giá gói AI ({formatVnd(aiPackageConfig.monthlyCost)}) chưa đồng bộ với đợt {activePeriod.monthLabel}
                    </p>
                    <p className="text-amber-700 dark:text-amber-300/90 mt-0.5">
                      Bấm đồng bộ để cập nhật số tiền đóng từng thành viên chưa nộp theo cấu hình mới.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={isSyncingPeriod}
                  onClick={handleManualSyncPeriod}
                  className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold h-8 px-3.5 whitespace-nowrap"
                >
                  {isSyncingPeriod ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 mr-1.5" />}
                  Đồng bộ tiến độ thu
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {counts.pending > 0 && (
                <div className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#111827] border border-amber-300/90 dark:border-amber-700/70 shadow-2xs flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 flex items-center justify-center flex-shrink-0">
                      <BellRing className="w-4 h-4" />
                    </span>
                    <div className="text-xs min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white">
                        Có {counts.pending} minh chứng chờ Admin duyệt
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        Kiểm tra ảnh bill chuyển khoản &amp; gửi biên lai Email
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const firstPending = memberRows.find((r) => r.status === "PENDING");
                      if (firstPending) {
                        const isSmall = typeof window !== "undefined" && window.innerWidth < 1280;
                        selectMemberForReview(firstPending.memberName, isSmall);
                        if (!isSmall) {
                          document.getElementById("admin-review-zone")?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }
                      }
                    }}
                    className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold h-8 px-3 whitespace-nowrap flex-shrink-0"
                  >
                    Duyệt ngay
                  </Button>
                </div>
              )}

              {myAdminRow && myAdminRow.status !== "PAID" && activePeriod?.status !== "CLOSED" && (
                <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-[#E0F2FE] via-[#F0F9FF] to-white dark:from-[#172554]/70 dark:via-[#111827] dark:to-[#111827] border border-[#38BDF8]/60 dark:border-[#3B82F6]/60 shadow-2xs flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#0284C7] dark:bg-[#3B82F6] text-white flex items-center justify-center flex-shrink-0">
                      <QrCode className="w-4 h-4" />
                    </span>
                    <div className="text-xs min-w-0">
                      <p className="font-bold text-[#0C4A6E] dark:text-sky-200">
                        Phần đóng của bạn ({myAdminRow.memberName}): {formatVnd(myAdminRow.amount)}
                      </p>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                        {myAdminRow.status === "PENDING"
                          ? "Đã nộp bill lên Drive — chờ xác nhận"
                          : "Mở VietQR chuyển tiền hoặc nộp ảnh bill lên Drive"}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openQrDialogFor(myAdminRow.memberName)}
                    className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-[#3B82F6] text-white text-xs font-semibold h-8 px-3 whitespace-nowrap flex-shrink-0"
                  >
                    <QrCode className="w-3.5 h-3.5 mr-1" />
                    QR &amp; Nộp bill
                  </Button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* KHU VỰC 1: TỔNG QUAN 4 THẺ BENTO */}
        <AiAdminOverviewSection
          activePeriod={activePeriod}
          aiPackageConfig={aiPackageConfig}
          aiBankSettings={aiBankSettings}
          autoReminder={autoReminder}
          totalUsersCount={listUsers.length}
          summary={summary}
          counts={{ all: counts.all, paid: counts.paid, unpaid: counts.unpaid }}
          copiedStk={copiedStk}
          onCopyStk={async () => {
            try {
              await navigator.clipboard.writeText(aiBankSettings.accountNumber);
              setCopiedStk(true);
              setTimeout(() => setCopiedStk(false), 1800);
            } catch {}
          }}
          onEditPeriod={(p) => {
            setEditingPeriod(p);
            setIsPeriodModalOpen(true);
          }}
          onDeletePeriod={handleDeletePeriod}
          onTogglePeriodStatus={handleTogglePeriodStatus}
          onOpenReminder={() => setIsReminderOpen(true)}
          onOpenAutoReminder={() => setIsAutoReminderOpen(true)}
          onOpenPackageConfig={() => setIsPackageModalOpen(true)}
          onOpenBankModal={() => setIsBankModalOpen(true)}
          onOpenQrDialog={() => openQrDialogFor()}
        />

        {/* KHU VỰC 2: DANH SÁCH + TIỆN ÍCH VẬN HÀNH + DUYỆT NHANH */}
        <section id="admin-review-zone" className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              2. Theo dõi thu tiền từng thành viên &amp; Duyệt minh chứng
            </h2>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_370px] 2xl:grid-cols-[minmax(0,1fr)_420px] gap-4 items-stretch">
            <div className="flex flex-col gap-4 min-w-0">
              <AiAdminMemberTable
                activePeriod={activePeriod}
                hasPackageConfig={Boolean(aiPackageConfig)}
                filteredRows={filteredRows}
                selectedMemberName={selectedRow?.memberName || ""}
                statusFilter={statusFilter}
                counts={{ all: counts.all, pending: counts.pending, paid: counts.paid, unpaid: counts.unpaid }}
                onFilterChange={setStatusFilter}
                onSelectMember={selectMemberForReview}
                onOpenReminder={() => setIsReminderOpen(true)}
                onOpenFirstSetup={() => {
                  if (!aiPackageConfig) setIsPackageModalOpen(true);
                  else setIsPeriodModalOpen(true);
                }}
              />

              {activePeriod && (
                <AiAdminUtilitiesRow
                  activePeriod={activePeriod}
                  summary={{ collected: summary.collected, packageCost: summary.packageCost }}
                  memberRowsCount={memberRows.length}
                  missingEmailMembers={missingEmailMembers}
                  recentActivities={recentActivities}
                  unpaidCount={counts.unpaid}
                  onExportCsv={handleExportPeriodCsv}
                  onSelectMember={(name) => setSelectedMemberName(name)}
                  onOpenReminder={() => setIsReminderOpen(true)}
                  onOpenAutoReminder={() => setIsAutoReminderOpen(true)}
                  onOpenPackageConfig={() => setIsPackageModalOpen(true)}
                />
              )}
            </div>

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
          </div>
        </section>
      </main>

      <AiAdminQrUploadModal
        open={isQrModalOpen}
        onOpenChange={setIsQrModalOpen}
        activePeriod={activePeriod}
        memberRows={memberRows}
        qrMemberName={qrMemberName}
        onChangeMemberName={setQrMemberName}
        bankSettings={aiBankSettings}
        fallbackMemberName={currentUser?.name || "ThanhVien"}
        proofPreview={adminProofPreview}
        proofBase64={adminProofBase64}
        proofNote={adminProofNote}
        onChangeNote={setAdminProofNote}
        isSubmitting={isSubmittingAdminProof}
        onPickProof={handlePickAdminProof}
        onSubmitProof={handleSubmitAdminProof}
      />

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

      <AiAutoReminderModal
        open={isAutoReminderOpen}
        onOpenChange={setIsAutoReminderOpen}
        schedule={autoReminder}
        dueDate={activePeriod?.dueDate}
        renewalDay={aiPackageConfig?.renewalDay}
        monthLabel={activePeriod?.monthLabel || "12/2026"}
        unpaidCount={counts.unpaid}
        onSaveSchedule={handleSaveAutoReminder}
        onRunTriggerNow={handleRunAutoReminderNow}
      />
    </div>
  );
};
