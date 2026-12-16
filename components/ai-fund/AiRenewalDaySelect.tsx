"use client";

import { parseRenewalDay } from "@/lib/ai-dates";

export function AiRenewalDaySelect({ value, onChange, id }: { value: string; onChange: (value: string) => void; id?: string }) {
  return <select id={id} aria-label="Ngày gia hạn hằng tháng" required value={parseRenewalDay(value) || ""} onChange={e => onChange(`Ngày ${e.target.value}`)} className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm">
    <option value="" disabled>Chọn ngày từ 1 đến 31</option>
    {Array.from({ length: 31 }, (_, i) => i + 1).map(day => <option key={day} value={day}>Ngày {day}</option>)}
  </select>;
}
