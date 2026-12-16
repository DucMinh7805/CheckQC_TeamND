"use client";

import React, { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ai-fund/AiDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AiPackageConfig, AiSplitMode, User } from "@/types";
import { computeEqualShare, formatVnd } from "@/lib/ai-fund";
import { Check, Loader2, SlidersHorizontal } from "lucide-react";
import { AiRoleBadge } from "./AiFundShared";
import { AiRenewalDaySelect } from "./AiRenewalDaySelect";
import { parseRenewalDay } from "@/lib/ai-dates";
import { clearAiDraft, useAiDraftState } from "@/lib/use-ai-draft";

interface AiPackageConfigModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  users: User[];
  initialConfig: AiPackageConfig | null;
  onSave: (config: AiPackageConfig) => Promise<void>;
}

const AiPackageConfigForm: React.FC<{
  users: User[];
  initialConfig: AiPackageConfig | null;
  onClose: () => void;
  onSave: (config: AiPackageConfig) => Promise<void>;
}> = ({ users, initialConfig, onClose, onSave }) => {
  const draftScope = `package:${initialConfig?.id || "new"}`;
  const [packageName, setPackageName] = useAiDraftState<string>(draftScope, "name",
    initialConfig?.packageName || "Gemini Pro"
  );
  const [monthlyCost, setMonthlyCost] = useAiDraftState<string>(draftScope, "cost",
    initialConfig?.monthlyCost ? String(initialConfig.monthlyCost) : ""
  );
  const [owner, setOwner] = useAiDraftState<string>(draftScope, "owner", initialConfig?.owner || "");
  const [renewalDay, setRenewalDay] = useAiDraftState<string>(draftScope, "renewal",
    initialConfig?.renewalDay || "Ngày 25"
  );
  const [endsAt, setEndsAt] = useAiDraftState(draftScope, "endsAt", initialConfig?.endsAt || "");
  const [isActive, setIsActive] = useAiDraftState(draftScope, "active", initialConfig?.isActive ?? true);
  const [autoRenew, setAutoRenew] = useAiDraftState(draftScope, "autoRenew", initialConfig?.autoRenew ?? true);
  const [splitMode, setSplitMode] = useAiDraftState<AiSplitMode>(draftScope, "split",
    initialConfig?.splitMode || "EQUAL"
  );
  const [members, setMembers] = useAiDraftState<string[]>(draftScope, "members", () => {
    if (initialConfig?.members && initialConfig.members.length > 0) {
      return initialConfig.members;
    }
    return users.filter((u) => u.ai_required).map((u) => u.name);
  });
  const [customAmounts, setCustomAmounts] = useAiDraftState<Record<string, number>>(draftScope, "amounts",
    () => initialConfig?.customAmounts || {}
  );
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errMsg, setErrMsg] = useState<string>("");

  const costNum = Math.max(0, Number(monthlyCost) || 0);
  const equalPerPerson = computeEqualShare(costNum, members.length);

  const toggleMember = (name: string) => {
    setMembers((prev) => {
      const exists = prev.includes(name);
      const next = exists ? prev.filter((n) => n !== name) : [...prev, name];
      if (!exists && splitMode === "CUSTOM" && customAmounts[name] === undefined) {
        const suggested = computeEqualShare(costNum, next.length);
        setCustomAmounts((cur) => ({ ...cur, [name]: suggested }));
      }
      return next;
    });
  };

  const handleResetToEqual = () => {
    const share = computeEqualShare(costNum, members.length);
    const updated: Record<string, number> = { ...customAmounts };
    members.forEach((m) => {
      updated[m] = share;
    });
    setCustomAmounts(updated);
  };

  const totalPlanned = useMemo(() => {
    if (splitMode === "EQUAL") {
      return equalPerPerson * members.length;
    }
    return members.reduce((sum, name) => {
      const amt = customAmounts[name] ?? equalPerPerson;
      return sum + Math.max(0, Number(amt) || 0);
    }, 0);
  }, [splitMode, members, customAmounts, equalPerPerson]);

  const diffAmount = totalPlanned - costNum;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packageName.trim()) {
      setErrMsg("Vui lòng nhập tên gói AI!");
      return;
    }
    if (!parseRenewalDay(renewalDay)) { setErrMsg("Chọn ngày gia hạn từ 1 đến 31."); return; }
    if (costNum <= 0) {
      setErrMsg("Vui lòng nhập giá mua gói / tháng lớn hơn 0!");
      return;
    }
    if (members.length === 0) {
      setErrMsg("Vui lòng chọn ít nhất 1 nhân sự tham gia gói!");
      return;
    }

    setIsSaving(true);
    setErrMsg("");
    try {
      const normalizedCustom: Record<string, number> = {};
      members.forEach((m) => {
        normalizedCustom[m] =
          splitMode === "CUSTOM"
            ? Math.max(0, Number(customAmounts[m] ?? equalPerPerson) || 0)
            : equalPerPerson;
      });

      await onSave({
        id: initialConfig?.id || `SRC_${crypto.randomUUID()}`,
        packageName: packageName.trim(),
        monthlyCost: costNum,
        owner: owner.trim(),
        renewalDay: renewalDay.trim() || "Ngày 25",
        endsAt: endsAt || undefined,
        splitMode,
        members,
        customAmounts: normalizedCustom,
        isActive,
        autoRenew,
      });
      clearAiDraft(draftScope);
      onClose();
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : "Không thể lưu cấu hình gói AI!");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
        {errMsg && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {errMsg}
        </div>
      )}

      {/* Phần 1: Thông tin gói mua - Lưới 2x2 đối xứng 50/50 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label htmlFor="pkg-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            Tên gói AI
          </label>
          <Input
            id="pkg-name"
            value={packageName}
            onChange={(e) => setPackageName(e.target.value)}
            placeholder="VD: Gemini Pro"
            className="rounded-xl h-10 text-[13px] font-semibold bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pkg-cost" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            Giá mua gói / tháng ({formatVnd(costNum)})
          </label>
          <div className="relative">
            <Input
              id="pkg-cost"
              type="number"
              min={0}
              step={1000}
              value={monthlyCost}
              onChange={(e) => setMonthlyCost(e.target.value)}
              placeholder="VD: 250000"
              className="rounded-xl h-10 pr-8 text-[13px] font-semibold tabular-nums bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
              đ
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pkg-owner" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            Chủ tài khoản mua
          </label>
          <Input
            id="pkg-owner"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            placeholder="VD: Minh"
            className="rounded-xl h-10 text-[13px] font-semibold bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pkg-renewal" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            Ngày gia hạn hàng tháng
          </label>
          <AiRenewalDaySelect
            id="pkg-renewal"
            value={renewalDay}
            onChange={setRenewalDay}
          />
        </div>
      </div>

      <label className="block text-xs font-semibold">Ngày kết thúc kỳ hiện tại
        <Input type="date" value={endsAt} onChange={e => setEndsAt(e.target.value)} className="mt-2" />
      </label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />Đang sử dụng (bỏ chọn để ngừng tạo đợt mới cho gói)</label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={autoRenew} onChange={e => setAutoRenew(e.target.checked)} className="mt-1" /><span>Tự tạo đợt mới khi đến ngày gia hạn<span className="block text-xs text-slate-500 mt-1">Mặc định bật. Chạy vào buổi sáng theo giờ Việt Nam, độc lập với hạn đóng. Bỏ chọn nếu muốn dừng sau kỳ hiện tại.</span></span></label>
      {/* Phần 2: Cách tính tiền cho thành viên - 2 thẻ đối xứng 50/50 */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
          Cách tính tiền cho thành viên
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setSplitMode("EQUAL")}
            className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
              splitMode === "EQUAL"
                ? "bg-[#EFF6FF] dark:bg-sky-950/40 border-[#0284C7] dark:border-[#3B82F6] ring-1 ring-[#0284C7]/20"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0 ${
                    splitMode === "EQUAL"
                      ? "border-[#0284C7] bg-[#0284C7] dark:border-[#3B82F6] dark:bg-[#3B82F6]"
                      : "border-slate-300 dark:border-slate-600"
                  }`}
                >
                  {splitMode === "EQUAL" && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                </span>
                <span className="text-[13px] font-bold text-slate-900 dark:text-white whitespace-nowrap">
                  Chia đều tự động
                </span>
              </div>
              <span className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 tabular-nums whitespace-nowrap">
                {formatVnd(equalPerPerson)} / người
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Lấy giá gói {formatVnd(costNum)} chia đều cho {members.length} người được chọn. Tự tính lại khi thêm hoặc bớt người.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setSplitMode("CUSTOM")}
            className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
              splitMode === "CUSTOM"
                ? "bg-[#EFF6FF] dark:bg-sky-950/40 border-[#0284C7] dark:border-[#3B82F6] ring-1 ring-[#0284C7]/20"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0 ${
                    splitMode === "CUSTOM"
                      ? "border-[#0284C7] bg-[#0284C7] dark:border-[#3B82F6] dark:bg-[#3B82F6]"
                      : "border-slate-300 dark:border-slate-600"
                  }`}
                >
                  {splitMode === "CUSTOM" && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                </span>
                <span className="text-[13px] font-bold text-slate-900 dark:text-white whitespace-nowrap">
                  Admin tự đặt từng người
                </span>
              </div>
              <span
                className={`text-xs font-semibold whitespace-nowrap ${
                  splitMode === "CUSTOM"
                    ? "text-[#0284C7] dark:text-sky-400"
                    : "text-slate-400"
                }`}
              >
                {splitMode === "CUSTOM" ? "Đang áp dụng" : "Linh hoạt"}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Admin tự điền số tiền riêng cho từng người ở bảng dưới. Thành viên chỉ thấy đúng số tiền của mình.
            </p>
          </button>
        </div>
      </div>

      {/* Phần 3: Chọn thành viên tham gia từ Web QC Users */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Chọn thành viên tham gia ({members.length}/{users.length} nhân sự Web QC)
          </span>
          {splitMode === "CUSTOM" && members.length > 0 && (
            <button
              type="button"
              onClick={handleResetToEqual}
              className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
            >
              Đặt lại mức chia đều ({formatVnd(equalPerPerson)})
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
          <div className="grid grid-cols-[minmax(0,1fr)_64px_108px] sm:grid-cols-[1fr_90px_140px] px-2.5 sm:px-3.5 py-2 bg-[#F8FAFC] dark:bg-[#172033] border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>Thành viên</span>
            <span className="text-center">Vai trò</span>
            <span className="text-right">Số tiền đóng</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
            {users.map((u) => {
              const checked = members.includes(u.name);
              const val =
                splitMode === "EQUAL"
                  ? equalPerPerson
                  : customAmounts[u.name] ?? equalPerPerson;

              return (
                <div
                  key={u.name}
                  className={`grid grid-cols-[minmax(0,1fr)_64px_108px] sm:grid-cols-[1fr_90px_140px] items-center px-2.5 sm:px-3.5 py-2.5 gap-1.5 sm:gap-2 transition ${
                    checked
                      ? "bg-white dark:bg-slate-900"
                      : "bg-[#F8FAFC] dark:bg-slate-900/40 opacity-65"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleMember(u.name)}
                    className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                  >
                    <span
                      className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center flex-shrink-0 transition ${
                        checked
                          ? "bg-[#0284C7] border-[#0284C7] dark:bg-[#3B82F6] dark:border-[#3B82F6] text-white"
                          : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600"
                      }`}
                    >
                      {checked && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {u.name}
                    </span>
                  </button>

                  <div className="flex justify-center">
                    <AiRoleBadge role={u.role} />
                  </div>

                  <div className="flex justify-end">
                    {!checked ? (
                      <span className="text-xs italic text-slate-400 whitespace-nowrap">
                        Không tham gia
                      </span>
                    ) : splitMode === "EQUAL" ? (
                      <span className="text-[13px] font-bold text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        {formatVnd(val)}
                      </span>
                    ) : (
                      <div className="relative w-24 sm:w-28">
                        <Input
                          type="number"
                          min={0}
                          step={1000}
                          aria-label={`Số tiền của ${u.name}`}
                          value={val}
                          onChange={(e) => {
                            const num = Math.max(0, Number(e.target.value) || 0);
                            setCustomAmounts((prev) => ({ ...prev, [u.name]: num }));
                          }}
                          className="h-8 pr-6 text-right text-[13px] font-semibold tabular-nums rounded-lg border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400">
                          đ
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      </div>

      {/* Phần 4: Thanh đối soát + Footer ghim cố định */}
      <div className="shrink-0 px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-3">
        <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/80 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
            Tổng thu {members.length} thành viên: <strong>{formatVnd(totalPlanned)}</strong> / Giá gói:{" "}
            <strong>{formatVnd(costNum)}</strong>
          </span>
          {costNum > 0 && (
            <span
              className={`px-2.5 py-0.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                diffAmount === 0
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                  : diffAmount > 0
                  ? "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800"
                  : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
              }`}
            >
              {diffAmount === 0
                ? "Khớp 100% giá gói"
                : diffAmount > 0
                ? `Dư quỹ ${formatVnd(diffAmount)}`
                : `Còn thiếu ${formatVnd(Math.abs(diffAmount))}`}
            </span>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => { clearAiDraft(draftScope); onClose(); }}
            className="rounded-xl font-semibold text-[13px] h-9 px-4"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
            className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[13px] h-9 px-5"
          >
            {isSaving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
            Lưu cấu hình gói
          </Button>
        </div>
      </div>
    </form>
  );
};

export const AiPackageConfigModal: React.FC<AiPackageConfigModalProps> = ({
  open,
  onOpenChange,
  users,
  initialConfig,
  onSave,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-[680px] max-h-[90vh] !flex flex-col gap-0 p-0 overflow-hidden bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-[#1E293B]">
        <DialogHeader className="shrink-0 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="flex items-center gap-2.5 text-[16px] font-bold text-slate-900 dark:text-white">
            <span className="p-2 rounded-xl bg-[#0284C7] text-white">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <div>
              <span className="block">Cấu hình Gói AI &amp; Số tiền đóng</span>
              <span className="block text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                Đợt đã tạo giữ nguyên giá và thành viên. Quay lại giữ bản nhập; Hủy bỏ bản nhập.
              </span>
            </div>
          </DialogTitle>
        </DialogHeader>

        {open && (
          <AiPackageConfigForm
            key={initialConfig?.id || "new-pkg"}
            users={users}
            initialConfig={initialConfig}
            onClose={() => onOpenChange(false)}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
