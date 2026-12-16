const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
let today = '2026-12-16';
let config = { ai_periods: [{ id: 'p', monthLabel: '12/2026', status: 'OPEN', members: ['An', 'Binh', 'Chi'], memberAmounts: { An: 44000, Binh: 44000, Chi: 44000 }, defaultPackage: 'Gemini' }] };
let mails = 0;
let failMail = false;
const sources = new Map();
let flags = [];
const payments = [{ month_label: '12/2026', member_name: 'Binh', status: 'PAID' }, { month_label: '12/2026', member_name: 'Chi', status: 'PENDING' }];
const context = vm.createContext({
  Date, Object, Array, String, Number, Boolean, isNaN, Error,
  getAppConfig: () => structuredClone(config),
  saveAppConfig: (key, value) => { config[key] = structuredClone(value); return { success: true }; },
  Utilities: { formatDate: () => today },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ScriptApp: { getProjectTriggers: () => { throw new Error('script.scriptapp not authorized'); } },
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => ({ getDataRange: () => ({ getValues: () => [['Name'], ['An'], ['Binh'], ['Chi']] }), getRange: () => ({ setValues: values => { flags = Array.from(values, row => row[0]); } }) }) }), flush() {} },
  ensureAiFundSheet: () => ({}),
  aiSaveSource: (_sheet, payload) => { sources.set(payload.id, structuredClone(payload)); return { status: 'success' }; },
  SHEET_USERS: 'Users',
  getAiFundData: () => ({ payments }),
  getUserEmailByName: name => name + '@example.test',
  getAdminEmails: () => ['admin@example.test'],
  generateAiId: () => 'schedule-' + Math.random(),
  normalizeAiMonthCompare: value => value,
  escapeHtmlGAS: value => value,
  formatVndGAS: value => String(value),
  aiSendReminder: ({ recipients }) => { assert.deepEqual(Array.from(recipients, member => member.name), ['An']); mails += recipients.length; if (failMail) throw new Error('simulated timeout'); return { sent_count: recipients.length, failed: [] }; },
  sendHtmlEmailSafe: () => { mails++; return 'sent'; },
  Logger: { log() {} },
});
vm.runInContext(fs.readFileSync('gas/ai-billing-updates.gs', 'utf8'), context);
const schedule = { enabled: true, scheduledDate: '2026-12-17', notifyMembers: true, notifyAdmin: true };
context.aiSaveReminderSchedule({ period_id: 'p', schedule });
context.checkAndNotifyUnpaidAiFund();
assert.equal(mails, 0);
today = '2026-12-17';
context.checkAndNotifyUnpaidAiFund();
assert.equal(mails, 2);
context.checkAndNotifyUnpaidAiFund();
context.aiRunReminderOnce('p', true);
assert.equal(mails, 2);
today = '2026-12-18';
context.checkAndNotifyUnpaidAiFund();
assert.equal(mails, 2);
context.aiSaveReminderSchedule({ period_id: 'p', schedule: { ...schedule, scheduledDate: today } });
config.ai_periods[0].status = 'CLOSED';
context.checkAndNotifyUnpaidAiFund();
assert.equal(mails, 2);
config.ai_periods[0].status = 'OPEN';
failMail = true;
context.checkAndNotifyUnpaidAiFund();
assert.equal(config.ai_auto_reminders.p.state, 'ERROR');
const afterFailure = mails;
context.checkAndNotifyUnpaidAiFund();
assert.equal(mails, afterFailure);
assert.throws(() => context.aiSaveReminderSchedule({ period_id: 'p', schedule: { ...schedule, scheduledDate: '2026-02-30' } }), /hợp lệ/);
config.ai_packages = [{ id: 'active', packageName: 'Gemini', members: ['An'], isActive: true }, { id: 'expired', packageName: 'Old', members: ['Binh'], isActive: true, autoRenew: false, endsAt: '2026-12-17' }];
context.aiSyncPackageCatalog();
context.aiSyncPackageCatalog();
assert.equal(sources.size, 2);
assert.equal(sources.get('expired').status, 'Hết hạn');
assert.deepEqual(flags, ['Gemini', '', '']);
assert.equal(config.ai_package_sync_date, today);
console.log('PASS: no early mail, one-time send, no repeat next day/manual rerun, skip paid/pending/closed, no duplicate after timeout, date validation. All email calls were mocked.');
console.log('PASS: idempotent source sync, expired membership removal and daily reconciliation.');
const original = { id: 'old', monthLabel: '12/2026', defaultPackage: 'Gemini', packageCost: 100000, packageEndsAt: '2027-01-06', dueDate: '2099-12-31', status: 'CLOSED' };
config = { ai_packages: [{ id: 'pkg', packageName: 'Gemini', members: ['An', 'Binh'], monthlyCost: 120000, splitMode: 'CUSTOM', customAmounts: { An: 40000, Binh: 80000 }, isActive: true, renewalDay: 'Ngày 7' }], ai_periods: [original] };
today = '2027-01-06';
assert.equal(context.aiCreateRenewalPeriods().created, 0);
assert.equal(config.ai_next_renewals.pkg, '2027-01-07');
today = '2027-01-07';
assert.equal(context.aiCreateRenewalPeriods().created, 1);
assert.equal(context.aiCreateRenewalPeriods().created, 0);
assert.equal(config.ai_periods.length, 2);
assert.equal(config.ai_periods[0].renewalDate, '2027-01-07');
assert.equal(config.ai_periods[0].packageEndsAt, '2027-02-06');
assert.equal(config.ai_periods[0].memberAmounts.Binh, 80000);
assert.deepEqual(config.ai_periods[1], original);
today = '2027-02-07';
assert.equal(context.aiCreateRenewalPeriods().created, 1);
assert.equal(config.ai_packages[0].endsAt, '2027-03-06');
config.ai_packages[0].isActive = false;
today = '2027-03-07';
assert.equal(context.aiCreateRenewalPeriods().created, 0);
console.log('PASS: auto renewal defaults on, ignores old deadline/closed status, snapshots custom shares, no duplicates, advances end date, respects manual stop; schedule save does not request trigger permissions.');
