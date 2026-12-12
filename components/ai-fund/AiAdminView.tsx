"use client";

import React, { useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { postAppData } from "@/lib/api";
import {
  AI_DRIVE_FOLDER_URL,
  ResolvedMemberPaymentRow,
  buildTransferContent,
  buildVietQrUrl,
  formatVnd,
  resolvePeriodMemberRows,
} from "@/lib/ai-fund";
import { AiBankSettings, AiBillingPeriod, AiSourceItem } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  BarChart3,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  FolderOpen,
  Loader2,
  MailWarning,
  Plus,
  RefreshCw,
  Settings,
  Store,
  Trash2,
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
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-5">
      {toastMsg && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold animate-in fade-in slide-in-from-bottom-3 ${
            toastMsg.type === "ok"
              ? "bg-teal-600 text-white border-teal-500"
              : "bg-rose-600 text-white border-rose-500"
          }`}
        >
          {toastMsg.text}
        </div>
      )}

      {/* Header matching user's mockup */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
            <span>KẾ HOẠCH THU QUỸ AI</span>
            <span>•</span>
            <span>{activePeriod?.dueDate ? `HẠN ${activePeriod.dueDate}` : "THEO ĐỢT LEADER TẠO"}</span>
            <span>•</span>
            <span>{formatVnd(activePeriod?.defaultAmount || bankForm.defaultAmount)}/NGƯỜI</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
            Quản lý thu tiền AI hàng tháng
          </h1>
        </div>

        {/* Top-right Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSubTab("COLLECT")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                subTab === "COLLECT"
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Thu tiền</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("SOURCES")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                subTab === "SOURCES"
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Nguồn mua ({aiFund.sources.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("DASHBOARD")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                subTab === "DASHBOARD"
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("SETTINGS")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                subTab === "SETTINGS"
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>QR & Thành viên</span>
            </button>
          </div>

          <Button
            onClick={() => {
              setEditingPeriod(null);
              setIsPeriodModalOpen(true);
            }}
            className="rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs h-9 px-3.5"
          >
            <CalendarPlus className="w-3.5 h-3.5 mr-1.5" />
            Tạo đợt thu
          </Button>

          <Button
            variant="outline"
            onClick={() => setIsAddMemberOpen(true)}
            className="rounded-xl font-bold text-xs h-9 px-3"
          >
            <UserPlus className="w-3.5 h-3.5 mr-1" />
            Thêm thành viên
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={() => loadData()}
            disabled={isLoading}
            title="Đồng bộ dữ liệu"
            className="rounded-xl h-9 w-9"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Period Switcher + Filters (shown in COLLECT and DASHBOARD) */}
      {(subTab === "COLLECT" || subTab === "DASHBOARD") && (
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {aiPeriods.length > 0 ? (
              <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-2 py-1 shadow-2xs">
                <button
                  type="button"
                  disabled={activePeriodIndex >= aiPeriods.length - 1}
                  onClick={() => {
                    const next = aiPeriods[activePeriodIndex + 1];
                    if (next) setSelectedPeriodId(next.id);
                  }}
                  className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                  title="Đợt cũ hơn"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  value={activePeriod?.id || ""}
                  onChange={(e) => setSelectedPeriodId(e.target.value)}
                  className="bg-transparent font-bold text-sm px-2 py-1 outline-none cursor-pointer text-slate-900 dark:text-white"
                >
                  {aiPeriods.map((p) => (
                    <option key={p.id} value={p.id} className="bg-white dark:bg-slate-900">
                      Đợt tháng {p.monthLabel}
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
                  className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                  title="Đợt mới hơn"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl">
                Chưa có đợt thu nào — bấm &quot;Tạo đợt thu&quot; để Leader mở tháng đầu tiên.
              </div>
            )}

            {activePeriod && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingPeriod(activePeriod);
                    setIsPeriodModalOpen(true);
                  }}
                  className="rounded-xl text-xs font-bold h-8"
                >
                  <Edit3 className="w-3.5 h-3.5 mr-1" />
                  Sửa đợt
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleTogglePeriodStatus(activePeriod)}
                  className={`rounded-xl text-xs font-bold h-8 ${
                    activePeriod.status === "CLOSED"
                      ? "border-amber-300 text-amber-700 bg-amber-50"
                      : ""
                  }`}
                >
                  {activePeriod.status === "CLOSED" ? "Mở lại đợt" : "Chốt đợt"}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeletePeriod(activePeriod)}
                  title="Xóa đợt thu"
                  className="rounded-xl h-8 w-8 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </>
            )}

            <a
              href={AI_DRIVE_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
            >
              <FolderOpen className="w-3.5 h-3.5 text-teal-600" />
              <span>Thư mục Drive</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
          </div>

          {subTab === "COLLECT" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                {(["ALL", "GEMINI_PRO", "OTHER"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPkgFilter(k)}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      pkgFilter === k
                        ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {k === "ALL" ? "Tất cả" : k === "GEMINI_PRO" ? "Gemini Pro" : "Khác"}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setStatusFilter("ALL")}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    statusFilter === "ALL" ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white" : "text-slate-500"
                  }`}
                >
                  Tất cả
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("PENDING")}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    statusFilter === "PENDING" ? "bg-blue-50 text-blue-700" : "text-slate-500"
                  }`}
                >
                  Chờ duyệt ({summary.pendingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("PAID")}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    statusFilter === "PAID" ? "bg-emerald-50 text-emerald-700" : "text-slate-500"
                  }`}
                >
                  Đã đóng
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter("UNPAID")}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    statusFilter === "UNPAID" ? "bg-amber-50 text-amber-700" : "text-slate-500"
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
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-5">
          {/* Progress header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                Tiến độ thu tiền {activePeriod ? `đợt ${activePeriod.monthLabel}` : ""}
              </h2>
              <p className="text-xs font-semibold text-slate-500 mt-0.5">
                Đã thu <strong className="text-slate-900 dark:text-white">{formatVnd(summary.totalPaid)}</strong> /{" "}
                {formatVnd(summary.totalExpected)} ({summary.paidCount}/{memberRows.length} thành viên)
                {activePeriod?.note ? ` • ${activePeriod.note}` : ""}
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-2">
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                <span className="text-emerald-600">{summary.paidCount} đã đóng</span>
                <span className="text-blue-600">{summary.pendingCount} chờ duyệt</span>
                <span className="text-amber-700">{summary.unpaidCount} chưa đóng</span>
                {summary.unpaidCount > 0 && activePeriod && (
                  <Button
                    size="sm"
                    onClick={() => setIsReminderOpen(true)}
                    className="h-7 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold px-2.5"
                  >
                    <MailWarning className="w-3.5 h-3.5 mr-1" />
                    Duyệt báo chưa đóng ({summary.unpaidCount})
                  </Button>
                )}
              </div>
              <div className="w-full sm:w-64 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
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
              <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                Chưa có đợt thu tiền AI nào. Hãy tạo đợt thu đầu tiên để bắt đầu!
              </p>
              <Button
                onClick={() => {
                  setEditingPeriod(null);
                  setIsPeriodModalOpen(true);
                }}
                className="rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold"
              >
                <CalendarPlus className="w-4 h-4 mr-1.5" />
                Tạo đợt thu đầu tiên
              </Button>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-10 text-center text-xs font-bold text-slate-500">
              Không có thành viên nào khớp bộ lọc hiện tại.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredRows.map((row) => {
                const isPaid = row.status === "PAID";
                const isPending = row.status === "PENDING";
                const isRejected = row.status === "REJECTED";
                return (
                  <div
                    key={row.memberName}
                    className={`rounded-2xl border p-4 transition hover:shadow-md flex flex-col justify-between gap-3 ${
                      isPending
                        ? "border-blue-300 dark:border-blue-800 bg-blue-50/20 dark:bg-blue-950/10"
                        : isPaid
                        ? "border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-black text-sm text-slate-900 dark:text-white truncate">
                            {row.memberName}
                          </h3>
                          <p className="text-[11px] text-slate-500 truncate">
                            {row.memberEmail || "Chưa có email"}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[10px] font-bold rounded-md">
                          {row.role}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-2 mt-2.5">
                        <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-[11px] font-extrabold">
                          {row.packageName}
                        </span>
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                          {formatVnd(row.amount)}/đợt
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setReviewRow(row)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        isPaid
                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100"
                          : isPending
                          ? "bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 text-blue-800 dark:text-blue-300 hover:bg-blue-100"
                          : isRejected
                          ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 hover:bg-rose-100"
                          : "bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-100/70"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {isPaid ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        ) : isRejected ? (
                          <XCircle className="w-3.5 h-3.5 text-rose-600" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isPaid
                            ? "Đã đóng"
                            : isPending
                            ? "Chờ duyệt ảnh"
                            : isRejected
                            ? "Đã từ chối"
                            : "Chưa đóng"}
                        </span>
                      </span>
                      <span className="text-[11px] opacity-80">
                        {isPending
                          ? "Bấm để duyệt"
                          : isPaid
                          ? "Xem biên lai"
                          : "Nhấn để xác nhận"}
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
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3.5 h-fit shadow-xs"
          >
            <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Store className="w-4 h-4 text-teal-600" />
              <span>{sourceForm.id ? "Cập nhật Nguồn mua" : "Thêm Nguồn mua gói AI"}</span>
            </h2>
            <p className="text-[11px] text-slate-500">
              Dữ liệu được lưu đồng bộ vào bảng Nguồn mua trong tab <strong>Quy_AI</strong> của Google Sheet.
            </p>
            <div className="space-y-1">
              <label className="text-xs font-bold">Tên gói / Tài khoản *</label>
              <Input
                value={sourceForm.name}
                onChange={(e) => setSourceForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="VD: Gemini Pro - Acc Team 1"
                className="rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold">Chủ tài khoản / Người mua gốc</label>
              <Input
                value={sourceForm.owner}
                onChange={(e) => setSourceForm((p) => ({ ...p, owner: e.target.value }))}
                placeholder="VD: Minh / Mail team"
                className="rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-xs font-bold">Chi phí gốc/tháng</label>
                <Input
                  type="number"
                  value={sourceForm.monthly_cost}
                  onChange={(e) => setSourceForm((p) => ({ ...p, monthly_cost: e.target.value }))}
                  placeholder="250000"
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold">Số slot</label>
                <Input
                  type="number"
                  value={sourceForm.slots}
                  onChange={(e) => setSourceForm((p) => ({ ...p, slots: e.target.value }))}
                  placeholder="5"
                  className="rounded-xl"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-xs font-bold">Ngày gia hạn</label>
                <Input
                  value={sourceForm.renewal_date}
                  onChange={(e) => setSourceForm((p) => ({ ...p, renewal_date: e.target.value }))}
                  placeholder="VD: 25 hàng tháng"
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold">Trạng thái</label>
                <select
                  value={sourceForm.status}
                  onChange={(e) => setSourceForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                >
                  <option value="Đang dùng">Đang dùng</option>
                  <option value="Tạm dừng">Tạm dừng</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold">Ghi chú</label>
              <Input
                value={sourceForm.note}
                onChange={(e) => setSourceForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="Ghi chú thêm..."
                className="rounded-xl"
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
                  className="rounded-xl text-xs font-bold"
                >
                  Hủy sửa
                </Button>
              )}
              <Button
                type="submit"
                disabled={isSavingSource}
                className="flex-1 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs"
              >
                {isSavingSource ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Plus className="w-4 h-4 mr-1.5" />}
                {sourceForm.id ? "Cập nhật Nguồn" : "Lưu Nguồn mua"}
              </Button>
            </div>
          </form>

          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Danh sách Nguồn mua gói AI ({aiFund.sources.length})
              </h3>
              <span className="text-xs font-bold text-teal-700 dark:text-teal-400">
                Tổng chi/tháng:{" "}
                {formatVnd(
                  aiFund.sources
                    .filter((s) => s.status !== "Tạm dừng")
                    .reduce((acc, s) => acc + (Number(s.monthly_cost) || 0), 0)
                )}
              </span>
            </div>

            {aiFund.sources.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Chưa có nguồn mua nào. Thêm nguồn ở form bên trái để theo dõi chi phí thực tế!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {aiFund.sources.map((src) => (
                  <div
                    key={src.id}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-black text-sm text-slate-900 dark:text-white">{src.name}</h4>
                        <p className="text-xs text-slate-500">Chủ TK: {src.owner || "—"}</p>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          src.status === "Tạm dừng"
                            ? "text-slate-500 border-slate-300"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }
                      >
                        {src.status}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold pt-1">
                      <span className="text-teal-700 dark:text-teal-400">{formatVnd(src.monthly_cost)}/tháng</span>
                      <span className="text-slate-600 dark:text-slate-300">{src.slots} slot</span>
                    </div>
                    {src.renewal_date && (
                      <p className="text-[11px] text-slate-500">Gia hạn: {src.renewal_date}</p>
                    )}
                    {src.note && <p className="text-[11px] text-slate-500 italic">{src.note}</p>}
                    <div className="flex justify-end gap-1.5 pt-1">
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
                        className="h-7 px-2 text-xs font-bold"
                      >
                        <Edit3 className="w-3.5 h-3.5 mr-1" /> Sửa
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteSource(src)}
                        className="h-7 px-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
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
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4 shadow-xs"
          >
            <h2 className="text-base font-black text-slate-900 dark:text-white">
              Cấu hình Ngân hàng & VietQR tự động
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold">Mã ngân hàng (VietQR)</label>
                <Input
                  value={bankForm.bankCode}
                  onChange={(e) => updateBankField({ bankCode: e.target.value })}
                  placeholder="MB"
                  className="rounded-xl font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold">Tên ngân hàng hiển thị</label>
                <Input
                  value={bankForm.bankName}
                  onChange={(e) => updateBankField({ bankName: e.target.value })}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold">Số tài khoản *</label>
                <Input
                  value={bankForm.accountNumber}
                  onChange={(e) => updateBankField({ accountNumber: e.target.value })}
                  className="rounded-xl font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold">Tên chủ tài khoản (tùy chọn)</label>
                <Input
                  value={bankForm.accountName}
                  onChange={(e) => updateBankField({ accountName: e.target.value })}
                  placeholder="VD: NGUYEN VAN A"
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold">Mức thu mặc định (VNĐ)</label>
                <Input
                  type="number"
                  value={bankForm.defaultAmount}
                  onChange={(e) => updateBankField({ defaultAmount: Number(e.target.value) || 50000 })}
                  className="rounded-xl font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold">Link trang /quy-ai (đính kèm vào Mail)</label>
                <Input
                  value={bankForm.portalUrl || ""}
                  onChange={(e) => updateBankField({ portalUrl: e.target.value })}
                  placeholder="https://.../quy-ai"
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-4">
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
                className="w-36 rounded-xl border border-slate-200 bg-white"
              />
              <div className="text-xs space-y-1">
                <p className="font-black text-slate-800 dark:text-white">Xem trước VietQR động</p>
                <p className="text-slate-600 dark:text-slate-300">
                  Khi thành viên quét mã, app ngân hàng sẽ tự điền số tiền{" "}
                  <strong>{formatVnd(bankForm.defaultAmount)}</strong> và nội dung{" "}
                  <strong className="text-teal-700 dark:text-teal-400">
                    {buildTransferContent("Nhu", activePeriod?.monthLabel || "12/2026")}
                  </strong>
                  .
                </p>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSavingBank}
              className="rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs px-5"
            >
              {isSavingBank && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              Lưu cấu hình QR & Email
            </Button>
          </form>

          {/* Users Col E AI Flag manager */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white">
                  Danh sách nhân sự đóng Quỹ AI (Cột E sheet Users)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Bật/tắt để phân biệt rõ ai trong team ND/QC cần đóng tiền AI.
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setIsAddMemberOpen(true)} className="rounded-xl text-xs font-bold">
                <UserPlus className="w-3.5 h-3.5 mr-1" /> Thêm
              </Button>
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {listUsers.map((u) => {
                const isBusy = togglingUser === u.name;
                return (
                  <div
                    key={u.name}
                    className="flex items-center justify-between p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white truncate">{u.name}</span>
                        <Badge variant="outline" className="text-[10px] font-bold">
                          {u.role}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">{u.email || "Chưa có email"}</p>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleUserAi(u.name, !u.ai_required, u.ai_package || "Gemini Pro")}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                        u.ai_required
                          ? "bg-teal-50 dark:bg-teal-950/50 border-teal-300 dark:border-teal-700 text-teal-800 dark:text-teal-300"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500"
                      }`}
                    >
                      {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>{u.ai_required ? `Có (${u.ai_package || "Gemini Pro"})` : "Không đóng"}</span>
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
        <DialogContent className="w-[calc(100%-1rem)] max-w-md rounded-3xl p-5 bg-white dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle className="text-base font-black">Thêm thành viên đóng Quỹ AI</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddMember} className="space-y-3 pt-2">
            <div className="space-y-1">
              <label className="text-xs font-bold">Tên hiển thị *</label>
              <Input
                value={newMember.name}
                onChange={(e) => setNewMember((p) => ({ ...p, name: e.target.value }))}
                placeholder="VD: Như"
                className="rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold">Email (nhận biên lai & nhắc nợ)</label>
              <Input
                type="email"
                value={newMember.email}
                onChange={(e) => setNewMember((p) => ({ ...p, email: e.target.value }))}
                placeholder="ten@gmail.com"
                className="rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-xs font-bold">Vai trò</label>
                <select
                  value={newMember.role}
                  onChange={(e) => setNewMember((p) => ({ ...p, role: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                >
                  <option value="WORKER">Nội Dung (ND)</option>
                  <option value="QC">QC</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold">Gói AI</label>
                <Input
                  value={newMember.ai_package}
                  onChange={(e) => setNewMember((p) => ({ ...p, ai_package: e.target.value }))}
                  className="rounded-xl"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsAddMemberOpen(false)} className="rounded-xl text-xs font-bold">
                Hủy
              </Button>
              <Button type="submit" disabled={isAddingMember} className="rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold">
                {isAddingMember && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
                Lưu thành viên
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
