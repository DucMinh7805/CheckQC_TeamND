"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { CreateTaskPayload } from "@/types";
import { useApp } from "@/context/AppContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  FilePlus2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Hash,
  Link2,
  AlertOctagon,
  User,
  ShieldCheck,
  Send,
  FileSpreadsheet,
  Mail,
  Zap,
  ArrowLeft,
  ClipboardPaste,
  Eraser,
} from "lucide-react";
import {
  cleanStr,
  combineQcErrorField,
  getVal,
  isStrictQcErrorRatio,
  parseQcErrorCount,
  parseSheetNdClipboardRow,
  validateQcErrorPair,
} from "@/lib/helpers";
import { QcErrorBox } from "@/components/task-modal/QcErrorBox";
import { soundService } from "@/lib/sound";

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    currentUser,
    appData,
    listUsers,
    availableMonths,
    activeWorkers,
    activeQCs,
    selectedMonth,
    createNewTask,
  } = useApp();

  const [idThang, setIdThang] = useState<string>("");
  const [taskTitle, setTaskTitle] = useState<string>("");
  const [soCau, setSoCau] = useState<string>("");
  const [workerName, setWorkerName] = useState<string>("");
  const [qcName, setQcName] = useState<string>("");
  const [qcDone, setQcDone] = useState<string>("");
  const [linkSp, setLinkSp] = useState<string>("");
  const [minhChung, setMinhChung] = useState<string>("");
  const [loi1Ratio, setLoi1Ratio] = useState<string>("");
  const [loi1Detail, setLoi1Detail] = useState<string>("");
  const [loi2Ratio, setLoi2Ratio] = useState<string>("");
  const [loi2Detail, setLoi2Detail] = useState<string>("");
  const [loi3Ratio, setLoi3Ratio] = useState<string>("");
  const [loi3Detail, setLoi3Detail] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [sendEmail, setSendEmail] = useState<boolean>(true);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showBacklogHelp, setShowBacklogHelp] = useState<boolean>(false);
  const [isQuickPasteOpen, setIsQuickPasteOpen] = useState<boolean>(false);
  const [quickPasteText, setQuickPasteText] = useState<string>("");
  const [quickPasteNotice, setQuickPasteNotice] = useState<string | null>(null);
  const [clipboardTip, setClipboardTip] = useState<string | null>(null);

  // Email của bạn Nội dung được chọn
  const workerObj = useMemo(() => {
    return listUsers.find((u) => cleanStr(u.name).toLowerCase() === cleanStr(workerName).toLowerCase());
  }, [listUsers, workerName]);

  const workerEmail = workerObj?.email || "";

  const hasOpenedRef = useRef<boolean>(false);

  // Khóa lưu tháng riêng biệt theo từng tài khoản người dùng đăng nhập
  const userMonthStorageKey = useMemo(() => {
    return currentUser?.name
      ? `qc_last_month_${cleanStr(currentUser.name).toLowerCase()}`
      : "qc_last_custom_month";
  }, [currentUser?.name]);

  // Khởi tạo các giá trị mặc định khi mở modal (Chỉ chạy 1 lần khi mở, không bao giờ reset khi đang gõ)
  useEffect(() => {
    if (isOpen) {
      if (!hasOpenedRef.current) {
        hasOpenedRef.current = true;
        let savedMonth: string | null = null;
        if (typeof window !== "undefined") {
          savedMonth = localStorage.getItem(userMonthStorageKey) || localStorage.getItem("qc_last_custom_month");
        }
        const defaultMonth =
          savedMonth ||
          (selectedMonth && selectedMonth !== "ALL"
            ? selectedMonth
            : availableMonths[0] || `${new Date().getMonth() + 1}/${new Date().getFullYear()}`);
        setIdThang(defaultMonth);
        setTaskTitle("");
        setSoCau("");
        setWorkerName("");
        setQcName(currentUser?.role === "QC" || currentUser?.role === "ADMIN" ? currentUser.name : "");
        setQcDone("");
        setLinkSp("");
        setMinhChung("");
        setLoi1Ratio("");
        setLoi1Detail("");
        setLoi2Ratio("");
        setLoi2Detail("");
        setLoi3Ratio("");
        setLoi3Detail("");
        setNote("");
        setSendEmail(true);
        setErrorMessage(null);
        setSuccessMessage(null);
        setShowBacklogHelp(false);
        setIsQuickPasteOpen(false);
        setQuickPasteText("");
        setQuickPasteNotice(null);
        setClipboardTip(null);
      }
    } else {
      hasOpenedRef.current = false;
    }
  }, [isOpen, userMonthStorageKey, selectedMonth, availableMonths, currentUser]);

  const matchPersonOption = (rawName: string, options: string[]) => {
    const cleaned = cleanStr(rawName);
    if (!cleaned) return "";
    const norm = cleaned.replace(/\s+/g, "").toLowerCase();
    const matched = options.find((opt) => cleanStr(opt).replace(/\s+/g, "").toLowerCase() === norm);
    return matched || cleaned;
  };

  const parsedQuickRow = useMemo(() => {
    const parsed = parseSheetNdClipboardRow(quickPasteText);
    if (!parsed) return null;
    return {
      ...parsed,
      matchedWorker: matchPersonOption(parsed.workerName, activeWorkers),
      matchedQc: matchPersonOption(parsed.qcName, activeQCs),
    };
  }, [quickPasteText, activeWorkers, activeQCs]);

  const duplicateExistingTask = useMemo(() => {
    if (!parsedQuickRow || !Array.isArray(appData)) return null;
    const targetLink = cleanStr(parsedQuickRow.linkSp).replace(/\/+$/, "").toLowerCase();
    const targetTitle = cleanStr(parsedQuickRow.taskTitle).toLowerCase();
    const targetWorker = cleanStr(parsedQuickRow.matchedWorker).toLowerCase();

    return appData.find((t) => {
      const existingLink = cleanStr(getVal(t, "Link sản phẩm")).replace(/\/+$/, "").toLowerCase();
      if (targetLink && existingLink && targetLink === existingLink) return true;
      const existingTitle = cleanStr(getVal(t, "Tên đề")).toLowerCase();
      const existingWorker = cleanStr(getVal(t, "Ai làm")).toLowerCase();
      return !!targetTitle && existingTitle === targetTitle && (!targetWorker || existingWorker === targetWorker);
    }) || null;
  }, [parsedQuickRow, appData]);

  const handlePasteFromClipboard = async () => {
    setClipboardTip(null);
    if (typeof navigator === "undefined" || !navigator.clipboard?.readText) {
      setClipboardTip("Trình duyệt không hỗ trợ đọc tự động — hãy bấm vào ô bên dưới rồi nhấn Ctrl+V.");
      return;
    }
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText && clipText.trim()) {
        setQuickPasteText(clipText);
      } else {
        setClipboardTip("Bộ nhớ tạm đang trống — hãy copy 1 hàng từ Sheet ND rồi thử lại.");
      }
    } catch {
      setClipboardTip("Trình duyệt chặn đọc Clipboard tự động — hãy bấm vào ô bên dưới rồi nhấn Ctrl+V.");
    }
  };

  const handleApplyQuickPaste = () => {
    if (!parsedQuickRow) return;
    if (parsedQuickRow.taskTitle) setTaskTitle(parsedQuickRow.taskTitle);
    if (parsedQuickRow.soCau) setSoCau(parsedQuickRow.soCau);
    if (parsedQuickRow.matchedWorker) setWorkerName(parsedQuickRow.matchedWorker);
    if (parsedQuickRow.matchedQc) setQcName(parsedQuickRow.matchedQc);
    if (parsedQuickRow.linkSp) setLinkSp(parsedQuickRow.linkSp);
    setErrorMessage(null);
    setSuccessMessage(null);
    setQuickPasteNotice(
      "Đã giải mã và điền sẵn từ Sheet ND! Bro kiểm tra lại ID/Tháng và nhập lỗi (nếu có) nhé."
    );
    setIsQuickPasteOpen(false);
  };

  const totalLiveErrorCount =
    (isStrictQcErrorRatio(loi1Ratio) ? parseQcErrorCount(loi1Ratio) : 0) +
    (isStrictQcErrorRatio(loi2Ratio) ? parseQcErrorCount(loi2Ratio) : 0) +
    (isStrictQcErrorRatio(loi3Ratio) ? parseQcErrorCount(loi3Ratio) : 0);

  const handleMonthChange = (newMonth: string) => {
    setIdThang(newMonth);
    if (newMonth.trim()) {
      try {
        localStorage.setItem(userMonthStorageKey, newMonth.trim());
        localStorage.setItem("qc_last_custom_month", newMonth.trim());
      } catch (e) {}
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!taskTitle.trim()) {
      soundService.playNotificationSound("alert");
      setErrorMessage("Vui lòng nhập Tên bài!");
      return;
    }
    if (!workerName.trim()) {
      soundService.playNotificationSound("alert");
      setErrorMessage("Vui lòng chọn nhân sự ở mục 'Ai làm'!");
      return;
    }

    const qcValidationErr =
      validateQcErrorPair("Lỗi lần 1", loi1Ratio, loi1Detail) ||
      validateQcErrorPair("Lỗi lần 2", loi2Ratio, loi2Detail) ||
      validateQcErrorPair("Lỗi lần 3", loi3Ratio, loi3Detail);
    if (qcValidationErr) {
      soundService.playNotificationSound("alert");
      setErrorMessage(qcValidationErr);
      return;
    }

    setIsSubmitting(true);

    if (idThang.trim()) {
      try {
        localStorage.setItem(userMonthStorageKey, idThang.trim());
        localStorage.setItem("qc_last_custom_month", idThang.trim());
      } catch (e) {}
    }

    const numericSoCau = soCau !== "" ? Math.max(0, parseInt(soCau, 10) || 0) : "";

    const payload: CreateTaskPayload & { send_email?: boolean } = {
      action: "create",
      id_thang: idThang.trim(),
      task_title: taskTitle.trim(),
      so_cau: numericSoCau,
      worker_name: workerName.trim(),
      worker_email: workerEmail,
      qc_name: qcName.trim() || currentUser?.name || "",
      qc_done: qcDone,
      link_sp: linkSp.trim(),
      minh_chung: minhChung.trim(),
      loi_1: combineQcErrorField(loi1Ratio, loi1Detail),
      loi_2: combineQcErrorField(loi2Ratio, loi2Detail),
      loi_3: combineQcErrorField(loi3Ratio, loi3Detail),
      nd_phan_hoi: "",
      note: note.trim(),
      send_email: sendEmail && !!workerEmail,
    };

    const res = await createNewTask(payload as any);
    setIsSubmitting(false);

    if (res.success) {
      soundService.playNotificationSound("success");
      setSuccessMessage("Đã tạo đề bài và ghi vào Google Sheets thành công!");
      setTimeout(() => {
        onClose();
      }, 900);
    } else {
      setErrorMessage(res.message || "Lỗi tạo đề bài!");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[96vw] sm:w-[94vw] xl:w-[90vw] max-w-[1240px] max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-white dark:bg-slate-900 rounded-3xl border-slate-200 dark:border-slate-800 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* Header: Đệm pr-12 để thoáng nút X */}
        <DialogHeader className="px-5 py-3.5 sm:px-6 sm:py-4 pr-12 border-b border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 text-white rounded-2xl shadow-md flex-shrink-0 ${isQuickPasteOpen ? "bg-amber-500 shadow-amber-500/20" : "bg-blue-600 shadow-blue-500/20"}`}>
              {isQuickPasteOpen ? <Zap className="w-5 h-5" /> : <FilePlus2 className="w-5 h-5" />}
            </div>
            <div>
              <DialogTitle className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
                {isQuickPasteOpen ? "Nhập nhanh từ Sheet ND" : "Nhập đề mới"}
              </DialogTitle>
              <p className="text-xs sm:text-[13px] font-semibold text-slate-500 dark:text-slate-400">
                {isQuickPasteOpen
                  ? "Copy nguyên 1 hàng bên Google Sheet ND rồi dán vào đây để tự điền vào form"
                  : "Phân công đề mới và ghi nhận lỗi QC (nếu có) trực tiếp lên Google Sheet"}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant={isQuickPasteOpen ? "outline" : "default"}
            onClick={() => {
              setClipboardTip(null);
              setIsQuickPasteOpen((prev) => !prev);
            }}
            className={`rounded-xl px-3.5 py-2 h-9.5 font-extrabold text-xs sm:text-sm flex items-center gap-1.5 flex-shrink-0 cursor-pointer transition-all ${
              isQuickPasteOpen
                ? "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                : "bg-amber-500 hover:bg-amber-600 text-white shadow-sm shadow-amber-500/25"
            }`}
          >
            {isQuickPasteOpen ? (
              <>
                <ArrowLeft className="w-4 h-4" />
                <span>Quay lại form</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                <span>Nhập nhanh từ Sheet ND</span>
              </>
            )}
          </Button>
        </DialogHeader>

        {isQuickPasteOpen ? (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-slate-900">
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain">
              <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 rounded-2xl p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm font-extrabold text-amber-900 dark:text-amber-200">
                    Cách dùng: Bôi đen & copy hàng trên Sheet ND (Tên đề → Link sản phẩm), sau đó Ctrl+V vào ô dưới:
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handlePasteFromClipboard}
                      className="rounded-xl h-8 px-3 text-xs font-extrabold bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100 cursor-pointer flex items-center gap-1.5"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      <span>Dán từ Clipboard</span>
                    </Button>
                    {quickPasteText && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setQuickPasteText("");
                          setClipboardTip(null);
                        }}
                        className="rounded-xl h-8 px-2.5 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer flex items-center gap-1"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </Button>
                    )}
                  </div>
                </div>
                <p className="text-[11px] sm:text-xs font-medium text-amber-800/90 dark:text-amber-300/90">
                  VD: <code className="bg-white/80 dark:bg-slate-900/70 px-1.5 py-0.5 rounded font-mono">Sách 2026 - Sinh lý hồng cầu... &#9; 30/11 &#9; 121 &#9; TRUE &#9; Như &#9; Minh &#9; TRUE &#9; https://faquiz.vn/...</code>
                </p>
                {clipboardTip && (
                  <p className="text-xs font-bold text-rose-700 dark:text-rose-300">{clipboardTip}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs sm:text-[13px] font-extrabold text-slate-700 dark:text-slate-300 uppercase">
                  Dữ liệu dán từ Sheet ND:
                </label>
                <Textarea
                  autoFocus
                  rows={4}
                  value={quickPasteText}
                  onChange={(e) => {
                    setClipboardTip(null);
                    setQuickPasteText(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && parsedQuickRow) {
                      e.preventDefault();
                      handleApplyQuickPaste();
                    }
                  }}
                  placeholder="Bấm vào đây rồi nhấn Ctrl+V để dán hàng vừa copy từ Google Sheet ND..."
                  className="bg-slate-50/70 dark:bg-slate-800/50 rounded-2xl text-sm font-mono p-3.5 border-slate-300 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 resize-y"
                />
              </div>

              {parsedQuickRow ? (
                <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/70 dark:border-emerald-800/60 pb-2">
                    <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-black text-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Kết quả giải mã sẵn sàng điền vào form</span>
                    </div>
                    {parsedQuickRow.rowCount > 1 && (
                      <span className="text-xs font-bold text-amber-800 bg-amber-100 dark:bg-amber-900/60 dark:text-amber-200 px-2.5 py-0.5 rounded-lg">
                        Bạn đang copy {parsedQuickRow.rowCount} hàng — hệ thống lấy hàng đầu tiên
                      </span>
                    )}
                  </div>

                  {duplicateExistingTask && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        Lưu ý: Đề này đã xuất hiện trên Sheet QC (tháng{" "}
                        {getVal(duplicateExistingTask, "ID/ tháng") || getVal(duplicateExistingTask, "ID/tháng") || "chưa rõ"}). Hãy kiểm tra tránh nhập trùng!
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="sm:col-span-2 bg-white dark:bg-slate-900/80 p-3 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50">
                      <span className="text-[11px] font-extrabold text-slate-500 uppercase block">Tên bài</span>
                      <span className="font-black text-slate-900 dark:text-white break-words">
                        {parsedQuickRow.taskTitle || <em className="text-slate-400 font-medium">(Trống)</em>}
                      </span>
                    </div>
                    <div className="bg-white dark:bg-slate-900/80 p-3 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50">
                      <span className="text-[11px] font-extrabold text-slate-500 uppercase block">Số câu</span>
                      <span className="font-black text-blue-700 dark:text-blue-300">
                        {parsedQuickRow.soCau || <em className="text-slate-400 font-medium">(Trống)</em>}
                      </span>
                    </div>
                    <div className="bg-white dark:bg-slate-900/80 p-3 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50">
                      <span className="text-[11px] font-extrabold text-slate-500 uppercase block">Ai làm / QC check</span>
                      <span className="font-black text-slate-900 dark:text-white">
                        {parsedQuickRow.matchedWorker || "?"} <span className="text-slate-400 font-bold">→ QC:</span> {parsedQuickRow.matchedQc || "?"}
                      </span>
                    </div>
                    <div className="sm:col-span-2 bg-white dark:bg-slate-900/80 p-3 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50">
                      <span className="text-[11px] font-extrabold text-slate-500 uppercase block">Link Sản Phẩm</span>
                      <span className="font-semibold text-blue-600 dark:text-blue-400 break-all text-xs sm:text-sm">
                        {parsedQuickRow.linkSp || <em className="text-slate-400">(Không có link)</em>}
                      </span>
                    </div>
                  </div>
                </div>
              ) : quickPasteText.trim() ? (
                <div className="bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-2xl p-4 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>
                    Chưa nhận diện được hàng dữ liệu từ Sheet ND. Hãy bôi đen trực tiếp các ô trên Google Sheet ND rồi copy (Ctrl+C) và dán vào đây.
                  </span>
                </div>
              ) : null}
            </div>

            <div className="p-3 sm:px-6 sm:py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/95 flex items-center justify-between gap-3 flex-shrink-0">
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
                Mẹo: Dán xong bấm <strong>Ctrl + Enter</strong> để điền nhanh vào form
              </span>
              <div className="flex items-center gap-2.5 ml-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsQuickPasteOpen(false)}
                  className="rounded-xl px-4 py-2 font-bold text-sm text-slate-600 dark:text-slate-300 h-10 cursor-pointer"
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  disabled={!parsedQuickRow}
                  onClick={handleApplyQuickPaste}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-sm px-5 py-2 h-10 rounded-xl shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Xong — Điền vào form</span>
                </Button>
              </div>
            </div>
          </div>
        ) : (
        /* Form Body 2 Cột Thoáng Rộng Trên Desktop */
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-slate-900">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain">
            {quickPasteNotice && (
              <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{quickPasteNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickPasteNotice(null)}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-900 px-2 py-0.5 rounded hover:bg-emerald-100 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* CỘT TRÁI: THÔNG TIN PHÂN CÔNG + ĐƯỜNG LINK + TRẠNG THÁI + GHI CHÚ */}
              <div className="lg:col-span-6 space-y-4">
                {/* KHUNG 1: THÔNG TIN PHÂN CÔNG */}
                <div className="bg-slate-50/70 dark:bg-slate-800/50 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-700 space-y-4">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200/70 dark:border-slate-700 pb-2.5">
                    <FileSpreadsheet className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>1. Thông Tin Phân Công Bài Làm</span>
                  </h3>

                  {/* Dòng 1: Tháng + Dropdown + Nút lưu ý đề tồn */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs sm:text-[13px] font-extrabold text-slate-700 dark:text-slate-300 uppercase flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-blue-500" />
                        <span>Tháng:</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowBacklogHelp((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700 transition-all cursor-pointer shadow-2xs"
                        title="Bấm để xem/ẩn hướng dẫn chọn ID đối với đề tồn"
                      >
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Lưu ý ID Đề tồn {showBacklogHelp ? "▲" : "▼"}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Input
                          type="text"
                          list="create-task-months"
                          placeholder="VD: 12/2026 hoặc 11.1/2026..."
                          value={idThang}
                          onChange={(e) => handleMonthChange(e.target.value)}
                          aria-label="Tháng kiểm tra"
                          className="bg-white dark:bg-slate-900 rounded-xl font-bold text-sm sm:text-[15px] h-10 pr-4"
                          required
                        />
                        <datalist id="create-task-months">
                          {availableMonths.map((m) => (
                            <option key={m} value={m}>
                              Tháng {m}
                            </option>
                          ))}
                        </datalist>
                      </div>

                      {availableMonths.length > 0 && (
                        <Select value={idThang} onValueChange={(val) => val && handleMonthChange(val)}>
                          <SelectTrigger className="w-auto px-3.5 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs sm:text-sm h-10 border-slate-200 dark:border-slate-700">
                            <span>Chọn tháng</span>
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-slate-200 dark:border-slate-800 shadow-xl max-h-56">
                            {availableMonths.map((m) => (
                              <SelectItem key={m} value={m} className="font-bold text-sm py-2">
                                Tháng {m}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>

                    {/* Gợi ý nhanh tối đa 6 kỳ gần nhất */}
                    {availableMonths.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="text-xs font-bold text-slate-500">Nhanh:</span>
                        {availableMonths.slice(0, 6).map((m) => {
                          const isSelected = idThang.trim() === m.trim();
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => handleMonthChange(m)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                                isSelected
                                  ? "bg-blue-600 text-white shadow-xs font-black"
                                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600"
                              }`}
                            >
                              {m}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Chỉ điểm Đề tồn (Thu gọn mặc định, mở khi bấm nút) */}
                    {showBacklogHelp && (
                      <div className="bg-amber-50/95 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800/60 rounded-xl p-3 text-xs sm:text-[13px] text-amber-950 dark:text-amber-200 space-y-1.5 mt-1 shadow-xs animate-in fade-in duration-150">
                        <div className="font-extrabold flex items-center justify-between text-amber-800 dark:text-amber-300">
                          <span>Chỉ điểm nhập ID ĐỀ TỒN:</span>
                          <button
                            type="button"
                            onClick={() => setShowBacklogHelp(false)}
                            className="text-xs text-amber-700 hover:text-amber-900 font-bold px-2 py-0.5 rounded hover:bg-amber-200/60 cursor-pointer"
                          >
                            Đóng ✕
                          </button>
                        </div>
                        <p className="leading-relaxed">
                          • <strong>Đề tồn 1 tháng:</strong> <code className="bg-amber-100 dark:bg-amber-900/50 px-1.5 py-0.5 rounded font-mono font-bold">(Tháng này - 1).1</code> (VD: lương T12 ➔ chọn <strong>11.1/2026</strong>).
                        </p>
                        <p className="leading-relaxed">
                          • <strong>Đề tồn nhiều tháng:</strong> ID dạng <code className="bg-blue-100 dark:bg-blue-900/50 px-1.5 py-0.5 rounded font-mono font-bold">(T11/2026, T + tháng check)</code>.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Dòng 2: Tên bài + Số câu */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="space-y-1.5 sm:col-span-8">
                      <label className="text-xs sm:text-[13px] font-extrabold text-slate-700 dark:text-slate-300 uppercase">
                        Tên bài:
                      </label>
                      <Input
                        type="text"
                        placeholder="Nhập tên bài kiểm tra..."
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                        aria-label="Tên bài kiểm tra"
                        className="bg-white dark:bg-slate-900 rounded-xl font-bold text-sm sm:text-[15px] h-10"
                        required
                      />
                    </div>

                    <div className="space-y-1.5 sm:col-span-4">
                      <label className="text-xs sm:text-[13px] font-extrabold text-slate-700 dark:text-slate-300 uppercase flex items-center gap-1">
                        <Hash className="w-4 h-4 text-blue-500" />
                        <span>Số câu:</span>
                      </label>
                      <Input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={soCau}
                        aria-label="Số lượng câu hỏi"
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "") {
                            setSoCau("");
                          } else {
                            const num = parseInt(val, 10);
                            setSoCau(isNaN(num) ? "" : String(Math.max(0, num)));
                          }
                        }}
                        className="bg-white dark:bg-slate-900 rounded-xl font-bold text-sm sm:text-[15px] h-10"
                      />
                    </div>
                  </div>

                  {/* Dòng 3: Ai làm + QC */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs sm:text-[13px] font-extrabold text-slate-700 dark:text-slate-300 uppercase flex items-center gap-1">
                        <User className="w-4 h-4 text-blue-500" />
                        <span>Ai làm:</span>
                      </label>
                      <Select value={workerName} onValueChange={(val) => val && setWorkerName(val)}>
                        <SelectTrigger className="w-full bg-white dark:bg-slate-900 rounded-xl font-bold text-sm sm:text-[15px] h-10">
                          <span>{workerName || "-- Chọn người làm --"}</span>
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-slate-200 dark:border-slate-800 shadow-xl max-h-56">
                          {activeWorkers.map((name) => (
                            <SelectItem key={name} value={name} className="font-semibold text-sm py-2">
                              {name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs sm:text-[13px] font-extrabold text-slate-700 dark:text-slate-300 uppercase flex items-center gap-1">
                        <ShieldCheck className="w-4 h-4 text-purple-500" />
                        <span>QC phụ trách:</span>
                      </label>
                      <Select value={qcName} onValueChange={(val) => val && setQcName(val)}>
                        <SelectTrigger className="w-full bg-white dark:bg-slate-900 rounded-xl font-bold text-sm sm:text-[15px] h-10">
                          <span>{qcName || "-- Chọn QC phụ trách --"}</span>
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-slate-200 dark:border-slate-800 shadow-xl max-h-56">
                          {activeQCs.map((name) => (
                            <SelectItem key={name} value={name} className="font-semibold text-sm py-2">
                              {name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* KHUNG 2: ĐƯỜNG LINK, TRẠNG THÁI & GHI CHÚ */}
                <div className="bg-slate-50/70 dark:bg-slate-800/50 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-700 space-y-4">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200/70 dark:border-slate-700 pb-2.5">
                    <Link2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>2. Đường Link, Trạng Thái & Ghi Chú</span>
                  </h3>

                  {/* Link Sản Phẩm & Minh Chứng 2 cột gọn */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs sm:text-[13px] font-extrabold text-slate-700 dark:text-slate-300 uppercase flex items-center gap-1">
                        <Link2 className="w-4 h-4 text-blue-500" />
                        <span>Link Sản Phẩm:</span>
                      </label>
                      <Input
                        type="text"
                        placeholder="https://docs.google.com/..."
                        value={linkSp}
                        onChange={(e) => setLinkSp(e.target.value)}
                        className="bg-white dark:bg-slate-900 rounded-xl font-semibold text-sm h-10"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs sm:text-[13px] font-extrabold text-slate-700 dark:text-slate-300 uppercase flex items-center gap-1">
                        <Link2 className="w-4 h-4 text-purple-500" />
                        <span>Link Minh Chứng:</span>
                      </label>
                      <Input
                        type="text"
                        placeholder="https://chat.zalo.me/..."
                        value={minhChung}
                        onChange={(e) => setMinhChung(e.target.value)}
                        className="bg-white dark:bg-slate-900 rounded-xl font-semibold text-sm h-10"
                      />
                    </div>
                  </div>

                  {/* Trạng Thái Duyệt Ban Đầu */}
                  <div className="space-y-1.5">
                    <label className="text-xs sm:text-[13px] font-extrabold text-slate-700 dark:text-slate-300 uppercase">
                      Trạng Thái Duyệt Ban Đầu:
                    </label>
                    <Select value={qcDone} onValueChange={(val) => setQcDone(val || "")}>
                      <SelectTrigger className="w-full bg-white dark:bg-slate-900 rounded-xl font-bold text-sm sm:text-[15px] h-10">
                        <span>
                          {qcDone === "✅"
                            ? "✅ Đã Pass"
                            : qcDone === "❌"
                            ? "❌ QC Sai"
                            : "⏳ Chờ duyệt (Chưa duyệt)"}
                        </span>
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-slate-200 dark:border-slate-800 shadow-xl">
                        <SelectItem value="" className="font-semibold text-sm py-2">
                          ⏳ Chờ duyệt (Chưa duyệt)
                        </SelectItem>
                        <SelectItem value="✅" className="font-semibold text-sm py-2 text-emerald-600">
                          ✅ Đã Pass
                        </SelectItem>
                        <SelectItem value="❌" className="font-semibold text-sm py-2 text-amber-600">
                          ❌ QC Sai
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Ghi Chú Chung (Note) */}
                  <div className="space-y-1.5">
                    <label className="text-xs sm:text-[13px] font-extrabold text-slate-700 dark:text-slate-300 uppercase">
                      Ghi Chú Chung (Note):
                    </label>
                    <Textarea
                      placeholder="Ghi chú thêm về đề này (nếu có)..."
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={2}
                      className="bg-white dark:bg-slate-900 rounded-xl text-sm sm:text-[15px] font-semibold border-slate-200 dark:border-slate-700 resize-y p-3"
                    />
                  </div>
                </div>
              </div>

              {/* CỘT PHẢI: KHUNG GHI NHẬN LỖI KIỂM TRA (2 Ô: SỐ LỖI + NỘI DUNG) */}
              <div className="lg:col-span-6 bg-slate-50/70 dark:bg-slate-800/50 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-700 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700 pb-2.5">
                  <h3 className="text-xs sm:text-sm font-extrabold text-rose-700 dark:text-rose-300 uppercase tracking-wider flex items-center gap-2">
                    <AlertOctagon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span>3. Ghi Nhận Lỗi Kiểm Tra (QC)</span>
                  </h3>
                  <span
                    className={`text-xs font-black px-2.5 py-0.5 rounded-lg border ${
                      totalLiveErrorCount > 0
                        ? "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800"
                        : "bg-white text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                    }`}
                  >
                    Tổng: {totalLiveErrorCount} lỗi
                  </span>
                </div>

                {[
                  {
                    key: "loi1",
                    label: "Lỗi Lần 1",
                    ratio: loi1Ratio,
                    setRatio: setLoi1Ratio,
                    detail: loi1Detail,
                    setDetail: setLoi1Detail,
                  },
                  {
                    key: "loi2",
                    label: "Lỗi Lần 2",
                    ratio: loi2Ratio,
                    setRatio: setLoi2Ratio,
                    detail: loi2Detail,
                    setDetail: setLoi2Detail,
                  },
                  {
                    key: "loi3",
                    label: "Lỗi Lần 3",
                    ratio: loi3Ratio,
                    setRatio: setLoi3Ratio,
                    detail: loi3Detail,
                    setDetail: setLoi3Detail,
                  },
                ].map((errItem) => (
                  <QcErrorBox
                    key={errItem.key}
                    label={errItem.label}
                    ratio={errItem.ratio}
                    detail={errItem.detail}
                    onRatioChange={(v) => {
                      setErrorMessage(null);
                      errItem.setRatio(v);
                    }}
                    onDetailChange={(v) => {
                      setErrorMessage(null);
                      errItem.setDetail(v);
                    }}
                    detailPlaceholder={`Nội dung ${errItem.label.toLowerCase()} (VD: C46: Sai đáp án...)`}
                    minRows={2}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Thông báo lỗi / thành công duy nhất sát Footer */}
          {errorMessage && (
            <div className="px-5 py-2.5 bg-rose-50 dark:bg-rose-950/80 border-t border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs sm:text-sm font-extrabold flex items-center gap-2 flex-shrink-0">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="px-5 py-2.5 bg-emerald-50 dark:bg-emerald-950/80 border-t border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-200 text-xs sm:text-sm font-extrabold flex items-center gap-2 flex-shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Footer Cố Định Gọn Gàng: Tùy Chọn Gửi Email + Nút Hủy & Lưu */}
          <div className="p-3 sm:px-6 sm:py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md flex flex-wrap items-center justify-between gap-2.5 flex-shrink-0 shadow-lg">
            <div className="flex items-center gap-2 min-w-0">
              {workerEmail ? (
                <label className="flex items-center gap-2 cursor-pointer text-xs sm:text-[13px] font-extrabold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/50 px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 shadow-2xs hover:bg-blue-100/70 transition">
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="truncate max-w-[230px] sm:max-w-xs" title={`Gửi email tới: ${workerEmail}`}>
                    Gửi mail cho {workerName}
                  </span>
                </label>
              ) : (
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Mẹo: Nếu có lỗi, nhập đủ Số lỗi/Tổng câu (VD: 2/50) vào ô bên phải
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isSubmitting}
                className="rounded-xl px-4 py-2 font-bold text-sm text-slate-600 dark:text-slate-300 h-10"
              >
                Hủy
              </Button>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-blue-600 hover:bg-blue-700 text-white font-black text-sm px-5 py-2 h-10 rounded-xl shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang lưu đề...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Lưu đề mới</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
