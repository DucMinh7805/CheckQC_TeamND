Quỹ AI backend update, installed in `QuyAI.gs` and published as version 33 on 16/12/2026.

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

`AI_SYNC_PACKAGE_CATALOG` reads the canonical saved catalog and can safely be retried after a partial failure. Client retries do not include mail or payment operations. Auto renewal defaults to enabled for active packages; `autoRenew: false` retains the end-date cutoff. The existing daily trigger creates each new billing period on/after its renewal date, independently of due dates and the previous period's OPEN/CLOSED status. It snapshots package price, split mode and membership, advances the package's current-cycle end date, and persists a next-renewal cursor. Deterministic IDs and script locks prevent duplicates after retries. Existing periods and payments remain unchanged. To stop renewal, disable the package or its auto-renew option.

Schedule saving does not call `ScriptApp.getProjectTriggers` or create triggers from the web-app execution context; those require extra authorization. The already installed daily trigger is reused.

Run `npm run test:ai` to verify date boundaries and reminder behavior with mocked email services.
