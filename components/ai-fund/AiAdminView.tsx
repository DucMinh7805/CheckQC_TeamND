"use client";

import React, { useMemo, useState } from "react";
import { useAiFundNavigation } from "@/lib/use-ai-fund-navigation";
import { useApp } from "@/context/AppContext";
import { postAppData } from "@/lib/api";
import { periodHasPayments, resolvePeriodPackage, upsertAiPackage, validatePeriodSave } from "@/lib/ai-billing";
import { isPackageAvailable, todayInVietnam } from "@/lib/ai-dates";
import { useAiPackageSync } from "@/lib/use-ai-package-sync";
import {
  ResolvedMemberPaymentRow,
  compressImageToBase64,
  formatVnd,
  formatDueDateVi,
  normalizeMonthCompareKey,
  normalizeVietQrBankCode,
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
} from "@/components/ai-fund/AiDialog";
import { BellRing, QrCode } from "lucide-react";
import { AiFundHeader } from "./AiFundShared";
import { AiPackageConfigModal } from "./AiPackageConfigModal";
import { AiBankConfigModal } from "./AiBankConfigModal";
import { AiCreatePeriodModal } from "./AiCreatePeriodModal";
import { AiReminderModal } from "./AiReminderModal";
import { AiAutoReminderModal } from "./AiAutoReminderModal";
import { AiDeadlineCalendarCard } from "./AiDeadlineCalendarCard";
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

  const navigation = useAiFundNavigation();
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<AiMemberStatusFilter>("ALL");
  const [selectedMemberName, setSelectedMemberName] = useState<string>("");
  const mobileReviewOpen = navigation.contains("review");
  const setMobileReviewOpen = (open: boolean) => navigation.setOpen("review", open);

  const isManagementOpen = navigation.active === "management";
  const setIsManagementOpen = (open: boolean) => navigation.setOpen("management", open);
  const isPackageModalOpen = navigation.active === "package";
  const setIsPackageModalOpen = (open: boolean) => navigation.setOpen("package", open);
  const isBankModalOpen = navigation.active === "bank";
  const setIsBankModalOpen = (open: boolean) => navigation.setOpen("bank", open);
  const isPeriodModalOpen = navigation.active === "period";
  const setIsPeriodModalOpen = (open: boolean) => navigation.setOpen("period", open);
  const [editingPeriod, setEditingPeriod] = useState<AiBillingPeriod | null>(null);
  const [editingPackage, setEditingPackage] = useState<AiPackageConfig | null>(null);
  const [newPeriodPackage, setNewPeriodPackage] = useState<AiPackageConfig | null>(null);
  const packages = useMemo(() => Array.isArray(appConfig?.ai_packages)
    ? appConfig.ai_packages
    : appConfig?.ai_package_config ? [appConfig.ai_package_config] : aiPackageConfig ? [aiPackageConfig] : [], [appConfig, aiPackageConfig]);
  const packageSync = useAiPackageSync(currentUser?.name || "");
  const openPackage = (pkg: AiPackageConfig | null) => {
    setEditingPackage(pkg);
    setIsPackageModalOpen(true);
  };
  const isReminderOpen = navigation.active === "reminder";
  const setIsReminderOpen = (open: boolean) => navigation.setOpen("reminder", open);
  const isAutoReminderOpen = navigation.active === "auto-reminder";
  const setIsAutoReminderOpen = (open: boolean) => navigation.setOpen("auto-reminder", open);

  const isQrModalOpen = navigation.active === "qr";
  const setIsQrModalOpen = (open: boolean) => navigation.setOpen("qr", open);
  const [qrMemberName, setQrMemberName] = useState<string>("");
  const [adminProofPreview, setAdminProofPreview] = useState<string>("");
  const [adminProofBase64, setAdminProofBase64] = useState<string>("");
  const [adminProofMime, setAdminProofMime] = useState<string>("image/jpeg");
  const [adminProofNote, setAdminProofNote] = useState<string>("");
  const [isSubmittingAdminProof, setIsSubmittingAdminProof] = useState<boolean>(false);

  const [copiedStk, setCopiedStk] = useState<boolean>(false);

  const [toastMsg, setToastMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const notify = (type: "ok" | "err", text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 4000);
  };

  const autoReminder = useMemo<AiAutoReminderSchedule | null>(() => {
    const periodId = (aiPeriods.find(period => period.id === selectedPeriodId) || aiPeriods[0])?.id;
    if (periodId && appConfig?.ai_auto_reminders?.[periodId]) return appConfig.ai_auto_reminders[periodId];
    return null;
  }, [appConfig, aiPeriods, selectedPeriodId]);

  const activePeriod = useMemo(() => {
    const found = aiPeriods.find((p) => p.id === selectedPeriodId);
    return found || aiPeriods[0] || null;
  }, [aiPeriods, selectedPeriodId]);
  const activePackage = useMemo(() => resolvePeriodPackage(activePeriod, packages, aiPackageConfig), [activePeriod, packages, aiPackageConfig]);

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
    const nextPackages = upsertAiPackage(packages, cfg);
    const ok = await saveConfigToServer("ai_packages", nextPackages);
    if (!ok) throw new Error("Không lưu được cấu hình gói AI lên Config.");
    const synced = await packageSync.enqueue();
    await loadData();
    notify(synced ? "ok" : "err", synced ? `Đã lưu gói ${cfg.packageName} & đồng bộ Google Sheet!` : "Gói đã lưu. Đồng bộ nguồn mua/thành viên đang chờ và sẽ tự thử lại khi có kết nối.");
  };

  const handleSaveBankSettings = async (settings: AiBankSettings) => {
    const ok = await saveConfigToServer("ai_bank_settings", settings);
    if (!ok) throw new Error("Không lưu được tài khoản nhận tiền!");
    notify("ok", "Đã cập nhật thông tin nhận tiền & VietQR!");
  };

  const handleSavePeriod = async (period: AiBillingPeriod) => {
    const source = packages.find(pkg => pkg.id === period.packageId);
    if (!aiPeriods.some(saved => saved.id === period.id) && source && !isPackageAvailable(source)) throw new Error("Gói đã ngừng hoặc hết hạn. Cập nhật gói trước khi tạo đợt mới.");
    validatePeriodSave(period, aiPeriods, aiFund.payments);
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
          ? `Đã đóng đợt ${period.monthLabel}; lịch sử được giữ nguyên.`
          : `Đã mở lại đợt Tháng ${period.monthLabel}.`
        : "Không thể cập nhật trạng thái đợt!"
    );
  };

  const handleDeletePeriod = async (period: AiBillingPeriod) => {
    if (periodHasPayments(period, aiFund.payments)) {
      notify("err", "Đợt đã có giao dịch. Hãy chốt đợt để giữ lịch sử thanh toán.");
      return;
    }
    if (typeof window !== "undefined" && !window.confirm(`Xóa đợt thu "${period.monthLabel}"?`)) return;
    const nextPeriods = aiPeriods.filter((p) => p.id !== period.id);
    const ok = await saveConfigToServer("ai_periods", nextPeriods);
    if (ok) {
      if (selectedPeriodId === period.id) setSelectedPeriodId(nextPeriods[0]?.id || "");
      notify("ok", `Đã xóa đợt Tháng ${period.monthLabel}.`);
    } else notify("err", "Không thể xóa đợt thu. Vui lòng thử lại.");
  };

  const handleSaveAutoReminder = async (nextSchedule: AiAutoReminderSchedule) => {
    if (!activePeriod) throw new Error("Chọn đợt thu trước khi đặt lịch.");
    await postAppData({ action: "AI_SAVE_REMINDER_SCHEDULE", period_id: activePeriod.id, schedule: nextSchedule });
    await loadData();
    notify(
      "ok",
      nextSchedule.enabled
        ? `Đã đặt lịch nhắc tự động ngày ${nextSchedule.scheduledDate}!`
        : "Đã tạm tắt lịch nhắc tự động."
    );
  };

  const handleRunAutoReminderNow = async () => {
    if (!activePeriod) return;
    const res = await postAppData({ action: "AI_RUN_AUTO_REMINDER_CHECK", period_id: activePeriod.id });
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
          setNewPeriodPackage(aiPackageConfig);
          setIsPeriodModalOpen(true);
        }}
      />

      {toastMsg && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[100] max-w-[calc(100%-2.5rem)] px-4 py-2.5 rounded-xl shadow-lg border text-[13px] font-semibold animate-in fade-in slide-in-from-bottom-3 ${
            toastMsg.type === "ok"
              ? "bg-[#0284C7] text-white border-sky-500"
              : "bg-rose-600 text-white border-rose-500"
          }`}
        >
          {toastMsg.text}
        </div>
      )}

      <main className="max-w-[1780px] mx-auto px-2.5 sm:px-6 lg:px-8 pt-3.5 sm:pt-5 space-y-5">
        {packageSync.pending && <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Gói đã lưu; đồng bộ nguồn mua/thành viên đang chờ. Hệ thống tự thử lại khi có mạng. <button type="button" onClick={() => void packageSync.retry()} className="font-semibold underline">Thử lại ngay</button></div>}
        <div className="flex justify-end"><Button variant="outline" onClick={() => setIsManagementOpen(true)}>Quản lý gói &amp; đợt thu</Button></div>
        {(counts.pending > 0 ||
          (myAdminRow && myAdminRow.status !== "PAID" && activePeriod?.status !== "CLOSED")) && (
          <section className="space-y-2">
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
          </section>
        )}

        {/* KHU VỰC 1: TỔNG QUAN 4 THẺ BENTO */}
        <AiAdminOverviewSection
          activePeriod={activePeriod}
          aiPackageConfig={activePackage}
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
            setSelectedPeriodId(p.id);
            setIsManagementOpen(true);
          }}
          onDeletePeriod={() => setIsManagementOpen(true)}
          onTogglePeriodStatus={() => setIsManagementOpen(true)}
          onOpenReminder={() => setIsReminderOpen(true)}
          onOpenAutoReminder={() => setIsAutoReminderOpen(true)}
          onOpenPackageConfig={() => setIsManagementOpen(true)}
          onOpenBankModal={() => setIsManagementOpen(true)}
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
                  if (!aiPackageConfig) openPackage(null);
                  else { setEditingPeriod(null); setNewPeriodPackage(aiPackageConfig); setIsPeriodModalOpen(true); }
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
                  onOpenPackageConfig={() => setIsManagementOpen(true)}
                />
              )}
            </div>

            <aside className="flex flex-col gap-4">
              <AiDeadlineCalendarCard isAdmin compact monthLabel={activePeriod?.monthLabel || ""} dueDate={activePeriod?.dueDate} renewalDay={activePackage?.renewalDay} scheduledRemindDate={autoReminder?.scheduledDate} autoReminderEnabled={Boolean(autoReminder?.enabled && autoReminder.state === "SCHEDULED")} isPeriodClosed={activePeriod?.status === "CLOSED"} unpaidCount={counts.unpaid} onEditDeadline={activePeriod ? () => { setEditingPeriod(activePeriod); setIsPeriodModalOpen(true); } : undefined} onScheduleAutoRemind={() => setIsAutoReminderOpen(true)} />
              <div className="hidden xl:block">
              <AiQuickReviewPanel
                row={selectedRow}
                monthLabel={activePeriod?.monthLabel || ""}
                bankSettings={aiBankSettings}
                onApprove={handleApprovePayment}
                onReject={handleRejectPayment}
                onResetToUnpaid={handleResetPayment}
              />
              </div>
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
        <DialogContent className="w-[calc(100%-1rem)] max-w-md max-h-[92vh] overflow-y-auto p-0 pt-12 bg-white dark:bg-slate-900 border-none shadow-none xl:hidden">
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

      <Dialog open={isManagementOpen} onOpenChange={setIsManagementOpen}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-3xl max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 p-4 sm:p-6">
          <DialogHeader><DialogTitle>Quản lý gói &amp; đợt thu</DialogTitle></DialogHeader>
          <p className="text-xs text-slate-500">Đóng đợt sẽ dừng nhận bill mới từ thành viên và dừng nhắc tự động cho đợt đó. Lịch sử và khoản chưa đóng được giữ; Admin có thể duyệt bill cũ hoặc mở lại đợt.</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Button variant="outline" className="h-11 justify-start" onClick={() => openPackage(null)}>+ Thêm gói AI</Button>
            <Button variant="outline" className="h-11 justify-start" onClick={() => { setIsBankModalOpen(true); }}>Tài khoản nhận tiền</Button>
            <Button className="h-11" onClick={() => { setEditingPeriod(null); setNewPeriodPackage(aiPackageConfig); setIsPeriodModalOpen(true); }}>+ Tạo đợt thu</Button>
          </div>
          <section className="space-y-3" aria-label="Danh mục gói AI">
            <h3 className="font-bold">Gói AI ({packages.length})</h3>
            {packages.map(pkg => <article key={pkg.id} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h4 className="font-bold break-words">{pkg.packageName}</h4><p className="text-sm text-slate-500">{!pkg.isActive ? "Ngừng dùng" : pkg.autoRenew !== false ? "Đang dùng · Tự gia hạn" : pkg.endsAt && pkg.endsAt < todayInVietnam() ? "Đã hết hạn" : "Đang sử dụng"} · {pkg.members.length} thành viên</p></div><span className="font-bold whitespace-nowrap">{formatVnd(pkg.monthlyCost)}</span></div>
              <p className="text-sm">Gia hạn: {pkg.renewalDay || "Chưa đặt"} · Kết thúc: {formatDueDateVi(pkg.endsAt) || "Chưa đặt"}</p>
              <div className="grid grid-cols-2 gap-2"><Button variant="outline" className="h-10" onClick={() => openPackage(pkg)}>Sửa gói</Button><Button className="h-10" disabled={!isPackageAvailable(pkg)} onClick={() => { setNewPeriodPackage(pkg); setEditingPeriod(null); setIsPeriodModalOpen(true); }}>Tạo đợt từ gói</Button></div>
            </article>)}
            {!packages.length && <p className="text-sm text-slate-500">Thêm gói đầu tiên để chọn khi tạo đợt thu.</p>}
          </section>
          <div className="space-y-3">
            <h3 className="font-bold">Đợt thu ({aiPeriods.length})</h3>
            {aiPeriods.map(p => <article key={p.id} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h3 className="font-bold">Đợt {p.monthLabel}</h3><p className="text-sm text-slate-500 break-words">{p.defaultPackage}</p></div>
                <span className="shrink-0 rounded-full bg-sky-50 dark:bg-sky-950 px-3 py-1 text-xs font-semibold">{p.status === "CLOSED" ? "Đã đóng đợt" : "Đang thu"}</span>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div><dt className="text-slate-500">Giá gói</dt><dd className="font-bold tabular-nums whitespace-nowrap">{formatVnd(p.packageCost)}</dd></div>
                <div><dt className="text-slate-500">Thành viên</dt><dd className="font-semibold">{p.members?.length || 0} người</dd></div>
                <div><dt className="text-slate-500">Hạn đóng</dt><dd className="font-semibold whitespace-nowrap">{formatDueDateVi(p.dueDate) || "Chưa đặt"}</dd></div>
                <div><dt className="text-slate-500">Kết thúc gói</dt><dd className="font-semibold whitespace-nowrap">{formatDueDateVi(p.packageEndsAt) || "Chưa đặt"}</dd></div>
              </dl>
              <div className="grid grid-cols-3 gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                <Button className="h-10" variant="outline" onClick={() => { setEditingPeriod(p); setIsPeriodModalOpen(true); }}>Sửa</Button>
                <Button className="h-10" variant="outline" title="Dừng nhận bill mới, giữ lịch sử và có thể mở lại" onClick={() => void handleTogglePeriodStatus(p)}>{p.status === "CLOSED" ? "Mở lại" : "Đóng đợt"}</Button>
                <Button className="h-10 text-rose-600" variant="outline" disabled={periodHasPayments(p, aiFund.payments)} title={periodHasPayments(p, aiFund.payments) ? "Đã có giao dịch; hãy chốt đợt để giữ lịch sử" : undefined} onClick={() => void handleDeletePeriod(p)}>Xóa</Button>
              </div>
            </article>)}
            {aiPeriods.length === 0 && <p className="py-4 text-sm">Chưa có đợt thu. Tạo đợt mới để bắt đầu.</p>}
          </div>
        </DialogContent>
      </Dialog>

      <AiPackageConfigModal
        open={isPackageModalOpen}
        onOpenChange={setIsPackageModalOpen}
        users={listUsers}
        initialConfig={editingPackage}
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
        }}
        users={listUsers}
        packageConfig={editingPeriod ? packages.find(pkg => pkg.id === editingPeriod.packageId) || aiPackageConfig : newPeriodPackage || aiPackageConfig}
        packages={packages}
        editingPeriod={editingPeriod}
        periods={aiPeriods}
        onSave={handleSavePeriod}
        onOpenPackageConfig={() => openPackage(null)}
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
        packageEndsAt={activePeriod?.packageEndsAt}
        renewalDay={activePackage?.renewalDay}
        monthLabel={activePeriod?.monthLabel || "12/2026"}
        unpaidCount={counts.unpaid}
        onSaveSchedule={handleSaveAutoReminder}
        onRunTriggerNow={handleRunAutoReminderNow}
      />
    </div>
  );
};
