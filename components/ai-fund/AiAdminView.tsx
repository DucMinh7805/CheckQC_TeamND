"use client";

import React, { useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { postAppData } from "@/lib/api";
import {
  AI_DRIVE_FOLDER_URL,
  ResolvedMemberPaymentRow,
  buildTransferContent,
  buildVietQrUrl,
  formatDueDateVi,
  formatRoleLabel,
  formatVnd,
  resolvePeriodMemberRows,
} from "@/lib/ai-fund";
import { AiBankSettings, AiBillingPeriod, AiSourceItem } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  FolderOpen,
  Lock,
  Loader2,
  MailWarning,
  Plus,
  RefreshCw,
  Settings,
  Store,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { AiCreatePeriodModal } from "./AiCreatePeriodModal";
import { AiProofReviewModal } from "./AiProofReviewModal";
import { AiReminderModal } from "./AiReminderModal";
import { AiDashboardPanel } from "./AiDashboardPanel";

type AdminSubTab = "COLLECT" | "SOURCES" | "DASHBOARD" | "SETTINGS";

export const AiAdminView: React.FC = () => {
  const {
    currentUser,
    listUsers,
    aiFund,
    aiPeriods,
    aiBankSettings,
    saveConfigToServer,
    loadData,
    isLoading,
  } = useApp();

  const [subTab, setSubTab] = useState<AdminSubTab>("COLLECT");
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [pkgFilter, setPkgFilter] = useState<"ALL" | "GEMINI_PRO" | "OTHER">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "PAID" | "UNPAID">("ALL");

  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState<boolean>(false);
  const [editingPeriod, setEditingPeriod] = useState<AiBillingPeriod | null>(null);
  const [reviewRow, setReviewRow] = useState<ResolvedMemberPaymentRow | null>(null);
  const [isReminderOpen, setIsReminderOpen] = useState<boolean>(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState<boolean>(false);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const notify = (type: "ok" | "err", text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 4500);
  };

  // Source form state
  const [sourceForm, setSourceForm] = useState<{
    id?: string;
    name: string;
    owner: string;
    monthly_cost: string;
    slots: string;
    renewal_date: string;
    status: string;
    note: string;
  }>({
    name: "",
    owner: "",
    monthly_cost: "",
    slots: "5",
    renewal_date: "",
    status: "Đang dùng",
    note: "",
  });
  const [isSavingSource, setIsSavingSource] = useState<boolean>(false);

  // Bank settings form state (derived until edited)
  const [bankDraft, setBankDraft] = useState<AiBankSettings | null>(null);
  const bankForm = bankDraft ?? aiBankSettings;
  const updateBankField = (patch: Partial<AiBankSettings>) => {
    setBankDraft((prev) => ({ ...(prev ?? aiBankSettings), ...patch }));
  };
  const [isSavingBank, setIsSavingBank] = useState<boolean>(false);
  const [togglingUser, setTogglingUser] = useState<string>("");

  // Add member form state
  const [newMember, setNewMember] = useState({
    name: "",
    email: "",
    pass: "1234",
    role: "WORKER",
    ai_package: "Gemini Pro",
  });
  const [isAddingMember, setIsAddingMember] = useState<boolean>(false);

  const activePeriodIndex = useMemo(() => {
    const idx = aiPeriods.findIndex((p) => p.id === selectedPeriodId);
    return idx >= 0 ? idx : aiPeriods.length > 0 ? 0 : -1;
  }, [aiPeriods, selectedPeriodId]);

  const activePeriod = useMemo(
    () => (activePeriodIndex >= 0 ? aiPeriods[activePeriodIndex] : null),
    [aiPeriods, activePeriodIndex]
  );

  const memberRows = useMemo(
    () => resolvePeriodMemberRows(activePeriod, listUsers, aiFund.payments),
    [activePeriod, listUsers, aiFund.payments]
  );

  const filteredRows = useMemo(() => {
    return memberRows.filter((r) => {
      if (pkgFilter === "GEMINI_PRO" && !r.packageName.toLowerCase().includes("gemini")) return false;
      if (pkgFilter === "OTHER" && r.packageName.toLowerCase().includes("gemini")) return false;
      if (statusFilter === "PENDING" && r.status !== "PENDING") return false;
      if (statusFilter === "PAID" && r.status !== "PAID") return false;
      if (statusFilter === "UNPAID" && r.status !== "UNPAID" && r.status !== "REJECTED") return false;
      return true;
    });
  }, [memberRows, pkgFilter, statusFilter]);

  const summary = useMemo(() => {
    const totalExpected = memberRows.reduce((s, r) => s + r.amount, 0);
    const totalPaid = memberRows.filter((r) => r.status === "PAID").reduce((s, r) => s + r.amount, 0);
    const paidCount = memberRows.filter((r) => r.status === "PAID").length;
    const pendingCount = memberRows.filter((r) => r.status === "PENDING").length;
    const unpaidRows = memberRows.filter((r) => r.status === "UNPAID" || r.status === "REJECTED");
    const percent = totalExpected > 0 ? Math.round((totalPaid / totalExpected) * 100) : 0;
    return {
      totalExpected,
      totalPaid,
      paidCount,
      pendingCount,
      unpaidCount: unpaidRows.length,
      unpaidRows,
      percent,
    };
  }, [memberRows]);

  const handleSavePeriod = async (period: AiBillingPeriod) => {
    const existsIdx = aiPeriods.findIndex((p) => p.id === period.id);
    const nextPeriods =
      existsIdx >= 0
        ? aiPeriods.map((p) => (p.id === period.id ? period : p))
        : [period, ...aiPeriods];

    const ok = await saveConfigToServer("ai_periods", nextPeriods);
    if (!ok) throw new Error("Không lưu được đợt thu lên Google Sheet Config.");
    setSelectedPeriodId(period.id);
    notify("ok", `Đã lưu đợt thu ${period.monthLabel}!`);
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
    notify("ok", `Đã duyệt đóng tiền cho ${params.row.memberName}${params.sendReceipt ? " & gửi biên lai Mail" : ""}!`);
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
    notify("ok", `Đã từ chối minh chứng của ${params.row.memberName} & gửi Mail thông báo.`);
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
    notify("ok", `Đã đặt lại trạng thái chưa đóng cho ${row.memberName}.`);
  };

  const handleSendReminders = async (params: {
    recipients: ResolvedMemberPaymentRow[];
    customNote: string;
  }) => {
    if (!activePeriod) return;
    const portalUrl =
      bankForm.portalUrl ||
      (typeof window !== "undefined" ? `${window.location.origin}/quy-ai` : "");
    const res = await postAppData({
      action: "AI_SEND_REMINDER",
      month_label: activePeriod.monthLabel,
      due_date: activePeriod.dueDate || "",
      bank_code: bankForm.bankCode,
      bank_name: bankForm.bankName,
      account_number: bankForm.accountNumber,
      account_name: bankForm.accountName,
      custom_note: params.customNote,
      portal_url: portalUrl,
      recipients: params.recipients.map((r) => ({
        name: r.memberName,
        email: r.memberEmail,
        amount: r.amount,
        package_name: r.packageName,
      })),
    });
    notify("ok", res?.message || `Đã gửi email nhắc tới ${params.recipients.length} thành viên.`);
  };

  const handleTogglePeriodStatus = async (period: AiBillingPeriod) => {
    const nextStatus: "OPEN" | "CLOSED" = period.status === "CLOSED" ? "OPEN" : "CLOSED";
    const nextPeriods = aiPeriods.map((p) =>
      p.id === period.id ? { ...p, status: nextStatus } : p
    );
    const ok = await saveConfigToServer("ai_periods", nextPeriods);
    if (ok) {
      notify("ok", nextStatus === "CLOSED" ? `Đã chốt đóng đợt ${period.monthLabel}.` : `Đã mở lại đợt ${period.monthLabel}.`);
    } else {
      notify("err", "Không thể cập nhật trạng thái đợt thu!");
    }
  };

  const handleDeletePeriod = async (period: AiBillingPeriod) => {
    if (typeof window !== "undefined" && !window.confirm(`Xóa đợt thu "${period.monthLabel}" khỏi danh sách? (Lịch sử giao dịch trong Sheet vẫn được giữ nguyên)`)) {
      return;
    }
    const nextPeriods = aiPeriods.filter((p) => p.id !== period.id);
    const ok = await saveConfigToServer("ai_periods", nextPeriods);
    if (ok) {
      if (selectedPeriodId === period.id) {
        setSelectedPeriodId(nextPeriods[0]?.id || "");
      }
      notify("ok", `Đã xóa đợt thu ${period.monthLabel}.`);
    } else {
      notify("err", "Không thể xóa đợt thu!");
    }
  };

  const handleSaveSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceForm.name.trim()) return;
    setIsSavingSource(true);
    try {
      await postAppData({
        action: "AI_SAVE_SOURCE",
        id: sourceForm.id,
        name: sourceForm.name.trim(),
        owner: sourceForm.owner.trim(),
        monthly_cost: Number(sourceForm.monthly_cost) || 0,
        slots: Number(sourceForm.slots) || 0,
        renewal_date: sourceForm.renewal_date.trim(),
        status: sourceForm.status,
        note: sourceForm.note.trim(),
      });
      setSourceForm({
        name: "",
        owner: "",
        monthly_cost: "",
        slots: "5",
        renewal_date: "",
        status: "Đang dùng",
        note: "",
      });
      await loadData();
      notify("ok", "Đã lưu nguồn mua gói AI vào tab Quy_AI!");
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Lỗi lưu nguồn mua!");
    } finally {
      setIsSavingSource(false);
    }
  };

  const handleDeleteSource = async (src: AiSourceItem) => {
    try {
      await postAppData({ action: "AI_DELETE_SOURCE", id: src.id });
      await loadData();
      notify("ok", `Đã xóa nguồn "${src.name}".`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Lỗi xóa nguồn mua!");
    }
  };

  const handleSaveBankSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingBank(true);
    try {
      const payload: AiBankSettings = {
        ...bankForm,
        portalUrl:
          bankForm.portalUrl?.trim() ||
          (typeof window !== "undefined" ? `${window.location.origin}/quy-ai` : ""),
      };
      const ok = await saveConfigToServer("ai_bank_settings", payload);
      if (ok) {
        setBankDraft(null);
        notify("ok", "Đã lưu thông tin VietQR & cấu hình Quỹ AI!");
      } else {
        notify("err", "Không thể lưu cấu hình!");
      }
    } finally {
      setIsSavingBank(false);
    }
  };

  const handleToggleUserAi = async (name: string, nextRequired: boolean, pkg = "Gemini Pro") => {
    setTogglingUser(name);
    try {
      await postAppData({
        action: "AI_TOGGLE_USER_FLAG",
        name,
        ai_required: nextRequired,
        ai_package: pkg,
      });
      await loadData();
      notify("ok", `Đã ${nextRequired ? "bật" : "tắt"} đóng Quỹ AI cho ${name}.`);
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Lỗi cập nhật sheet Users!");
    } finally {
      setTogglingUser("");
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMember.name.trim()) return;
    setIsAddingMember(true);
    try {
      await postAppData({
        action: "AI_ADD_MEMBER",
        ...newMember,
      });
      await loadData();
      setIsAddMemberOpen(false);
      setNewMember({ name: "", email: "", pass: "1234", role: "WORKER", ai_package: "Gemini Pro" });
      notify("ok", "Đã thêm thành viên đóng Quỹ AI vào sheet Users!");
    } catch (err: unknown) {
      notify("err", err instanceof Error ? err.message : "Lỗi thêm thành viên!");
    } finally {
      setIsAddingMember(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {toastMsg && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl shadow-lg border text-[13px] font-semibold animate-in fade-in slide-in-from-bottom-3 ${
            toastMsg.type === "ok"
              ? "bg-teal-700 text-white border-teal-600"
              : "bg-rose-600 text-white border-rose-500"
          }`}
        >
          {toastMsg.text}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
            <span>QUỸ AI</span>
            <span className="opacity-50">•</span>
            <span>{activePeriod?.dueDate ? `HẠN ${formatDueDateVi(activePeriod.dueDate)}` : "CHƯA CÓ ĐỢT"}</span>
            <span className="opacity-50">•</span>
            <span className="tabular-nums">{formatVnd(activePeriod?.defaultAmount || bankForm.defaultAmount)}/NGƯỜI</span>
          </p>
          <h1 className="text-[22px] sm:text-[26px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug mt-0.5">
            Quản lý thu tiền AI
          </h1>
        </div>

        {/* Single-row toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <nav
            aria-label="Phân hệ Quỹ AI"
            className="inline-flex items-center p-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <button
              type="button"
              onClick={() => setSubTab("COLLECT")}
              className={`inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full text-[13px] font-semibold transition cursor-pointer ${
                subTab === "COLLECT"
                  ? "bg-teal-700 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Thu tiền</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("SOURCES")}
              className={`inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full text-[13px] font-semibold transition cursor-pointer ${
                subTab === "SOURCES"
                  ? "bg-teal-700 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Nguồn mua ({aiFund.sources.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("DASHBOARD")}
              className={`inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full text-[13px] font-semibold transition cursor-pointer ${
                subTab === "DASHBOARD"
                  ? "bg-teal-700 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Thống kê</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("SETTINGS")}
              className={`inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full text-[13px] font-semibold transition cursor-pointer ${
                subTab === "SETTINGS"
                  ? "bg-teal-700 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Cài đặt</span>
            </button>
          </nav>

          <Button
            onClick={() => {
              setEditingPeriod(null);
              setIsPeriodModalOpen(true);
            }}
            className="rounded-full bg-teal-700 hover:bg-teal-800 text-white font-semibold text-[13px] h-10 px-4 shadow-xs gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo đợt</span>
          </Button>

          <Button
            variant="outline"
            onClick={() => setIsAddMemberOpen(true)}
            className="rounded-full bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 font-semibold text-[13px] h-10 px-3.5 gap-1.5"
          >
            <UserPlus className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span className="hidden sm:inline">Thành viên</span>
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={() => loadData()}
            disabled={isLoading}
            title="Đồng bộ dữ liệu"
            aria-label="Đồng bộ dữ liệu"
            className="rounded-full bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 h-10 w-10"
          >
            <RefreshCw className={`w-4 h-4 text-slate-600 dark:text-slate-300 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Period Switcher + Filters */}
      {(subTab === "COLLECT" || subTab === "DASHBOARD") && (
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {aiPeriods.length > 0 ? (
              <div className="inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-full px-1.5 h-9 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <button
                  type="button"
                  disabled={activePeriodIndex >= aiPeriods.length - 1}
                  onClick={() => {
                    const next = aiPeriods[activePeriodIndex + 1];
                    if (next) setSelectedPeriodId(next.id);
                  }}
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                  title="Đợt cũ hơn"
                  aria-label="Đợt cũ hơn"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                </button>
                <select
                  id="admin-period-select"
                  name="adminPeriod"
                  aria-label="Chọn đợt thu"
                  value={activePeriod?.id || ""}
                  onChange={(e) => setSelectedPeriodId(e.target.value)}
                  className="bg-transparent font-semibold text-[13px] px-2 py-1 outline-none cursor-pointer text-slate-900 dark:text-white"
                >
                  {aiPeriods.map((p) => (
                    <option key={p.id} value={p.id} className="bg-white dark:bg-slate-900">
                      Tháng {p.monthLabel}{p.status === "CLOSED" ? " (Đã chốt)" : ""}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={activePeriodIndex <= 0}
                  onClick={() => {
                    const prev = aiPeriods[activePeriodIndex - 1];
                    if (prev) setSelectedPeriodId(prev.id);
                  }}
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                  title="Đợt mới hơn"
                  aria-label="Đợt mới hơn"
                >
                  <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                </button>
              </div>
            ) : (
              <span className="text-[13px] font-medium text-slate-500">Chưa có đợt thu nào</span>
            )}

            {/* Compact grouped period utilities */}
            <div className="inline-flex items-center h-9 px-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-xs font-semibold text-slate-600 dark:text-slate-300">
              {activePeriod && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPeriod(activePeriod);
                      setIsPeriodModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Sửa</span>
                  </button>
                  <span className="w-px h-3.5 bg-slate-200 dark:bg-slate-700" />
                  <button
                    type="button"
                    onClick={() => handleTogglePeriodStatus(activePeriod)}
                    className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-full transition cursor-pointer ${
                      activePeriod.status === "CLOSED"
                        ? "text-amber-700 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {activePeriod.status === "CLOSED" ? (
                      <Unlock className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                    <span>{activePeriod.status === "CLOSED" ? "Mở lại" : "Chốt sổ"}</span>
                  </button>
                  <span className="w-px h-3.5 bg-slate-200 dark:bg-slate-700" />
                </>
              )}

              <a
                href={AI_DRIVE_FOLDER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-teal-700 dark:hover:text-teal-300 transition"
              >
                <FolderOpen className="w-3.5 h-3.5 text-teal-600" />
                <span>Drive</span>
                <ExternalLink className="w-3 h-3 opacity-50" />
              </a>

              {activePeriod && (
                <>
                  <span className="w-px h-3.5 bg-slate-200 dark:bg-slate-700" />
                  <button
                    type="button"
                    onClick={() => handleDeletePeriod(activePeriod)}
                    title="Xóa đợt thu"
                    aria-label="Xóa đợt thu"
                    className="inline-flex items-center justify-center w-7 h-7 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {subTab === "COLLECT" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-xs font-semibold">
                {(["ALL", "GEMINI_PRO", "OTHER"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPkgFilter(k)}
                    className={`px-3 h-7 rounded-full transition cursor-pointer ${
                      pkgFilter === k
                        ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {k === "ALL" ? "Tất cả" : k === "GEMINI_PRO" ? "Gemini Pro" : "Khác"}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center p-1 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setStatusFilter("ALL")}
                  className={`px-3 h-7 rounded-full transition cursor-pointer ${
                    statusFilter === "ALL"
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  Tất cả
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("PENDING")}
                  className={`px-3 h-7 rounded-full transition cursor-pointer ${
                    statusFilter === "PENDING"
                      ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  Chờ duyệt{summary.pendingCount > 0 ? ` (${summary.pendingCount})` : ""}
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("PAID")}
                  className={`px-3 h-7 rounded-full transition cursor-pointer ${
                    statusFilter === "PAID"
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  Đã đóng
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("UNPAID")}
                  className={`px-3 h-7 rounded-full transition cursor-pointer ${
                    statusFilter === "UNPAID"
                      ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  Chưa đóng
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 1: COLLECT */}
      {subTab === "COLLECT" && (
        <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-5">
          {/* Progress header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                Tiến độ thu tiền {activePeriod ? `tháng ${activePeriod.monthLabel}` : ""}
              </h2>
              <p className="text-[13px] text-slate-500 mt-0.5 tabular-nums">
                Đã thu <span className="font-bold text-slate-900 dark:text-white">{formatVnd(summary.totalPaid)}</span> /{" "}
                {formatVnd(summary.totalExpected)} ({summary.paidCount}/{memberRows.length} thành viên)
                {activePeriod?.note ? ` · ${activePeriod.note}` : ""}
              </p>
            </div>

            <div className="flex flex-col gap-2 w-full sm:w-80">
              <div className="flex items-center justify-between gap-3 text-xs font-semibold">
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-emerald-700 dark:text-emerald-400">{summary.paidCount} đã đóng</span>
                  {summary.pendingCount > 0 && (
                    <span className="text-blue-700 dark:text-blue-400">{summary.pendingCount} chờ duyệt</span>
                  )}
                  <span className="text-amber-700 dark:text-amber-400">{summary.unpaidCount} chưa đóng</span>
                </div>

                {summary.unpaidCount > 0 && activePeriod && (
                  <button
                    type="button"
                    onClick={() => setIsReminderOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800 text-xs font-semibold transition cursor-pointer"
                  >
                    <MailWarning className="w-3.5 h-3.5" />
                    <span>Gửi nhắc</span>
                  </button>
                )}
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-600 rounded-full transition-all duration-500"
                  style={{ width: `${summary.percent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Member Cards Grid */}
          {!activePeriod ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-500">Chưa có đợt thu nào.</p>
              <Button
                onClick={() => {
                  setEditingPeriod(null);
                  setIsPeriodModalOpen(true);
                }}
                className="rounded-full bg-teal-700 hover:bg-teal-800 text-white font-semibold text-[13px] px-5"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Tạo đợt thu đầu tiên
              </Button>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-10 text-center text-[13px] font-medium text-slate-500">
              Không có thành viên khớp bộ lọc.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredRows.map((row) => {
                const isPaid = row.status === "PAID";
                const isPending = row.status === "PENDING";
                const isRejected = row.status === "REJECTED";
                return (
                  <div
                    key={row.memberName}
                    className={`rounded-2xl border p-4 sm:p-5 transition hover:shadow-sm flex flex-col justify-between gap-4 ${
                      isPending
                        ? "border-blue-300/90 dark:border-blue-800 bg-blue-50/20 dark:bg-blue-950/10"
                        : isPaid
                        ? "border-emerald-200/90 dark:border-emerald-900 bg-white dark:bg-slate-900"
                        : "border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300"
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-[15px] text-slate-900 dark:text-white truncate">
                          {row.memberName}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold flex-shrink-0">
                          {formatRoleLabel(row.role)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-xs font-semibold">
                          {row.packageName}
                        </span>
                        <span className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatVnd(row.amount)}/tháng
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setReviewRow(row)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-[13px] font-semibold transition cursor-pointer ${
                        isPaid
                          ? "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/80"
                          : isPending
                          ? "bg-blue-50/90 dark:bg-blue-950/40 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300 hover:bg-blue-100/80"
                          : isRejected
                          ? "bg-rose-50/90 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100/80"
                          : "bg-amber-50/60 dark:bg-amber-950/30 border-amber-200/90 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-100/70"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {isPaid ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        ) : isRejected ? (
                          <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                        ) : (
                          <Clock className="w-4 h-4" />
                        )}
                        <span>
                          {isPaid
                            ? "Đã đóng"
                            : isPending
                            ? "Chờ duyệt"
                            : isRejected
                            ? "Từ chối"
                            : "Chưa đóng"}
                        </span>
                      </span>
                      <span className="text-xs font-medium opacity-80">
                        {isPending ? "Duyệt ảnh" : isPaid ? "Biên lai" : "Xác nhận"}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: SOURCES */}
      {subTab === "SOURCES" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleSaveSource}
            className="bg-white dark:bg-slate-900 rounded-[22px] border border-slate-200/80 dark:border-slate-800 p-5 space-y-3.5 h-fit shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
          >
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Store className="w-4 h-4 text-teal-600" />
              <span>{sourceForm.id ? "Cập nhật nguồn" : "Thêm nguồn mua"}</span>
            </h2>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tên gói / Tài khoản *</label>
              <Input
                value={sourceForm.name}
                onChange={(e) => setSourceForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="VD: Gemini Pro - Team 1"
                className="rounded-xl h-9 text-[13px]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Chủ tài khoản</label>
              <Input
                value={sourceForm.owner}
                onChange={(e) => setSourceForm((p) => ({ ...p, owner: e.target.value }))}
                placeholder="VD: Minh"
                className="rounded-xl h-9 text-[13px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Chi phí / tháng</label>
                <Input
                  type="number"
                  value={sourceForm.monthly_cost}
                  onChange={(e) => setSourceForm((p) => ({ ...p, monthly_cost: e.target.value }))}
                  placeholder="250000"
                  className="rounded-xl h-9 text-[13px] tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Số slot</label>
                <Input
                  type="number"
                  value={sourceForm.slots}
                  onChange={(e) => setSourceForm((p) => ({ ...p, slots: e.target.value }))}
                  placeholder="5"
                  className="rounded-xl h-9 text-[13px] tabular-nums"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Ngày gia hạn</label>
                <Input
                  value={sourceForm.renewal_date}
                  onChange={(e) => setSourceForm((p) => ({ ...p, renewal_date: e.target.value }))}
                  placeholder="VD: Ngày 25"
                  className="rounded-xl h-9 text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Trạng thái</label>
                <select
                  value={sourceForm.status}
                  onChange={(e) => setSourceForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] font-semibold"
                >
                  <option value="Đang dùng">Đang dùng</option>
                  <option value="Tạm dừng">Tạm dừng</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Ghi chú</label>
              <Input
                value={sourceForm.note}
                onChange={(e) => setSourceForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="Ghi chú..."
                className="rounded-xl h-9 text-[13px]"
              />
            </div>
            <div className="flex gap-2 pt-1">
              {sourceForm.id && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setSourceForm({
                      name: "",
                      owner: "",
                      monthly_cost: "",
                      slots: "5",
                      renewal_date: "",
                      status: "Đang dùng",
                      note: "",
                    })
                  }
                  className="rounded-xl text-xs font-semibold h-9"
                >
                  Hủy
                </Button>
              )}
              <Button
                type="submit"
                disabled={isSavingSource}
                className="flex-1 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-[13px] h-9"
              >
                {isSavingSource ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Plus className="w-4 h-4 mr-1.5" />}
                {sourceForm.id ? "Cập nhật" : "Lưu nguồn"}
              </Button>
            </div>
          </form>

          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-[22px] border border-slate-200/80 dark:border-slate-800 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Nguồn mua ({aiFund.sources.length})
              </h3>
              <span className="text-[13px] font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                Tổng chi:{" "}
                {formatVnd(
                  aiFund.sources
                    .filter((s) => s.status !== "Tạm dừng")
                    .reduce((acc, s) => acc + (Number(s.monthly_cost) || 0), 0)
                )}
                /tháng
              </span>
            </div>

            {aiFund.sources.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-slate-400">
                Chưa có nguồn mua nào.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {aiFund.sources.map((src) => (
                  <div
                    key={src.id}
                    className="p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-[14px] text-slate-900 dark:text-white">{src.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5">{src.owner || "—"}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          src.status === "Tạm dừng"
                            ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                            : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        }`}
                      >
                        {src.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[13px] font-semibold pt-1 tabular-nums">
                      <span className="text-teal-700 dark:text-teal-400">{formatVnd(src.monthly_cost)}/tháng</span>
                      <span className="text-slate-600 dark:text-slate-300">{src.slots} slot</span>
                    </div>
                    {src.renewal_date && (
                      <p className="text-xs text-slate-500">Gia hạn: {src.renewal_date}</p>
                    )}
                    {src.note && <p className="text-xs text-slate-400">{src.note}</p>}
                    <div className="flex justify-end gap-1 pt-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setSourceForm({
                            id: src.id,
                            name: src.name,
                            owner: src.owner,
                            monthly_cost: String(src.monthly_cost),
                            slots: String(src.slots),
                            renewal_date: src.renewal_date || "",
                            status: src.status,
                            note: src.note || "",
                          })
                        }
                        className="h-7 px-2.5 text-xs font-semibold"
                      >
                        <Edit3 className="w-3.5 h-3.5 mr-1" /> Sửa
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteSource(src)}
                        className="h-7 px-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" /> Xóa
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: DASHBOARD */}
      {subTab === "DASHBOARD" && (
        <AiDashboardPanel
          periods={aiPeriods}
          activePeriod={activePeriod}
          users={listUsers}
          payments={aiFund.payments}
          sources={aiFund.sources}
        />
      )}

      {/* SUB-TAB 4: SETTINGS & MEMBERS */}
      {subTab === "SETTINGS" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Bank & VietQR settings */}
          <form
            onSubmit={handleSaveBankSettings}
            className="bg-white dark:bg-slate-900 rounded-[22px] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
          >
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Tài khoản nhận & VietQR
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Mã ngân hàng</label>
                <Input
                  value={bankForm.bankCode}
                  onChange={(e) => updateBankField({ bankCode: e.target.value })}
                  placeholder="MB"
                  className="rounded-xl h-9 text-[13px] font-semibold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tên ngân hàng</label>
                <Input
                  value={bankForm.bankName}
                  onChange={(e) => updateBankField({ bankName: e.target.value })}
                  className="rounded-xl h-9 text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Số tài khoản *</label>
                <Input
                  value={bankForm.accountNumber}
                  onChange={(e) => updateBankField({ accountNumber: e.target.value })}
                  className="rounded-xl h-9 text-[13px] font-semibold tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Chủ tài khoản</label>
                <Input
                  value={bankForm.accountName}
                  onChange={(e) => updateBankField({ accountName: e.target.value })}
                  placeholder="Tùy chọn"
                  className="rounded-xl h-9 text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Mức thu mặc định</label>
                <Input
                  type="number"
                  value={bankForm.defaultAmount}
                  onChange={(e) => updateBankField({ defaultAmount: Number(e.target.value) || 50000 })}
                  className="rounded-xl h-9 text-[13px] font-semibold tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Link /quy-ai</label>
                <Input
                  value={bankForm.portalUrl || ""}
                  onChange={(e) => updateBankField({ portalUrl: e.target.value })}
                  placeholder="https://.../quy-ai"
                  className="rounded-xl h-9 text-[13px]"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={buildVietQrUrl({
                  bankCode: bankForm.bankCode,
                  accountNumber: bankForm.accountNumber,
                  accountName: bankForm.accountName,
                  amount: bankForm.defaultAmount,
                  addInfo: buildTransferContent("Nhu", activePeriod?.monthLabel || "12/2026"),
                })}
                alt="Preview VietQR"
                className="w-28 rounded-xl border border-slate-200 bg-white flex-shrink-0"
              />
              <div className="text-xs space-y-1 min-w-0">
                <p className="font-bold text-slate-800 dark:text-white">Mẫu VietQR</p>
                <p className="font-semibold text-teal-700 dark:text-teal-400 truncate">
                  {buildTransferContent("Nhu", activePeriod?.monthLabel || "12/2026")}
                </p>
                <p className="text-slate-500 font-semibold tabular-nums">{formatVnd(bankForm.defaultAmount)}</p>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSavingBank}
              className="rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-[13px] h-9 px-5"
            >
              {isSavingBank && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              Lưu cấu hình
            </Button>
          </form>

          {/* Users Col E AI Flag manager */}
          <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Thành viên đóng Quỹ AI
              </h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setIsAddMemberOpen(true)}
                className="rounded-xl text-xs font-semibold h-8"
              >
                <UserPlus className="w-3.5 h-3.5 mr-1" /> Thêm
              </Button>
            </div>

            <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
              {listUsers.map((u) => {
                const isBusy = togglingUser === u.name;
                return (
                  <div
                    key={u.name}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200/85 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[14px] text-slate-900 dark:text-white truncate">
                          {u.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px] font-semibold">
                          {formatRoleLabel(u.role)}
                        </span>
                      </div>
                      {u.email && <p className="text-xs text-slate-400 truncate mt-0.5">{u.email}</p>}
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleUserAi(u.name, !u.ai_required, u.ai_package || "Gemini Pro")}
                      className={`px-3 h-8 rounded-full text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 flex-shrink-0 ${
                        u.ai_required
                          ? "bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-700 text-teal-700 dark:text-teal-300"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{u.ai_required ? u.ai_package || "Gemini Pro" : "Không đóng"}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <AiCreatePeriodModal
        open={isPeriodModalOpen}
        onOpenChange={setIsPeriodModalOpen}
        users={listUsers}
        defaultAmount={bankForm.defaultAmount}
        editingPeriod={editingPeriod}
        onSave={handleSavePeriod}
      />

      <AiProofReviewModal
        open={!!reviewRow}
        onOpenChange={(open) => {
          if (!open) setReviewRow(null);
        }}
        row={reviewRow}
        monthLabel={activePeriod?.monthLabel || ""}
        adminName={currentUser?.name || "Admin"}
        onApprove={handleApprovePayment}
        onReject={handleRejectPayment}
        onResetToUnpaid={handleResetPayment}
      />

      <AiReminderModal
        open={isReminderOpen}
        onOpenChange={setIsReminderOpen}
        unpaidRows={summary.unpaidRows}
        monthLabel={activePeriod?.monthLabel || ""}
        dueDate={activePeriod?.dueDate}
        bankSettings={bankForm}
        onSendReminders={handleSendReminders}
      />

      {/* Add Member Dialog */}
      <Dialog open={isAddMemberOpen} onOpenChange={setIsAddMemberOpen}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-md rounded-2xl p-5 bg-white dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Thêm thành viên</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddMember} className="space-y-3.5 pt-1">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tên hiển thị *</label>
              <Input
                value={newMember.name}
                onChange={(e) => setNewMember((p) => ({ ...p, name: e.target.value }))}
                placeholder="VD: Như"
                className="rounded-xl h-9 text-[13px]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Email</label>
              <Input
                type="email"
                value={newMember.email}
                onChange={(e) => setNewMember((p) => ({ ...p, email: e.target.value }))}
                placeholder="ten@gmail.com"
                className="rounded-xl h-9 text-[13px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Vai trò</label>
                <select
                  value={newMember.role}
                  onChange={(e) => setNewMember((p) => ({ ...p, role: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] font-semibold"
                >
                  <option value="WORKER">Nội dung</option>
                  <option value="QC">QC</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Gói AI</label>
                <Input
                  value={newMember.ai_package}
                  onChange={(e) => setNewMember((p) => ({ ...p, ai_package: e.target.value }))}
                  className="rounded-xl h-9 text-[13px]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsAddMemberOpen(false)} className="rounded-xl text-xs font-semibold h-9">
                Hủy
              </Button>
              <Button type="submit" disabled={isAddingMember} className="rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold h-9 px-4">
                {isAddingMember && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
                Lưu
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
