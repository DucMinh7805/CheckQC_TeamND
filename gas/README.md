Quỹ AI backend update, installed in `QuyAI.gs` and published as version 32 on 16/12/2026.

Replace the old `checkAndNotifyUnpaidAiFund` function with the contents of `ai-billing-updates.gs`. Keep all other existing GAS helpers. In `handleAiFundAction`, immediately after `const action = payload.action;`, add:

```js
if (action === "AI_SYNC_PACKAGE_CATALOG") return aiSyncPackageCatalog();
if (action === "AI_SAVE_REMINDER_SCHEDULE") return aiSaveReminderSchedule(payload);
if (action === "AI_RUN_AUTO_REMINDER_CHECK") return aiRunReminderOnce(payload.period_id, true);
if (action === "AI_SUBMIT_PROOF") {
  const period = (getAppConfig().ai_periods || []).find(function(p) {
    return normalizeAiMonthCompare(p.monthLabel) === normalizeAiMonthCompare(payload.month_label);
  });
  if (period && period.status === "CLOSED") return {
    status: "error", message: "Đợt đã đóng, không nhận bill mới. Liên hệ Admin để mở lại đợt."
  };
}
```

The existing daily 8–9 AM Vietnam trigger now checks `ai_auto_reminders` by period ID. Each date has a persistent state and is claimed before mail is sent. Completed or failed attempts are never automatically repeated; a new date creates a new schedule. Legacy `ai_auto_reminder` settings do not activate emails. No reminder was sent during deployment or verification.

`AI_SYNC_PACKAGE_CATALOG` reads the canonical saved catalog and can safely be retried after a partial failure. Client retries do not include mail or payment operations. Package end dates are inclusive; new periods are blocked after the final day in Vietnam time, while existing periods and payments are retained. The daily trigger also reconciles expired sources and user membership flags once per date, independently of whether a reminder is scheduled.

Run `npm run test:ai` to verify date boundaries and reminder behavior with mocked email services.
