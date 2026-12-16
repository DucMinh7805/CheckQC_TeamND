/** Quỹ AI updates. Installed into QuyAI.gs alongside the existing helpers. */
function aiSyncPackageCatalog() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return aiSyncPackageCatalogUnlocked(); } finally { lock.releaseLock(); }
}

function aiSyncPackageCatalogUnlocked() {
  const config = getAppConfig();
  const packages = Array.isArray(config.ai_packages) ? config.ai_packages : (config.ai_package_config ? [config.ai_package_config] : []);
  const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  const sheet = ensureAiFundSheet();
  packages.forEach(function(pkg) {
    const available = pkg.isActive && (pkg.autoRenew !== false || !pkg.endsAt || String(pkg.endsAt) >= today);
    const result = aiSaveSource(sheet, {
      id: pkg.id, name: pkg.packageName, owner: pkg.owner, monthly_cost: pkg.monthlyCost,
      slots: (pkg.members || []).length, renewal_date: pkg.renewalDay,
      status: available ? 'Đang dùng' : (pkg.endsAt && pkg.endsAt < today ? 'Hết hạn' : 'Ngừng dùng'),
      note: (pkg.endsAt ? 'Kết thúc: ' + pkg.endsAt + '. ' : '') + (pkg.splitMode === 'CUSTOM' ? 'Tự đặt từng người' : 'Chia đều')
    });
    if (result.status === 'error') throw new Error(result.message);
  });
  const users = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USERS);
  if (!users) throw new Error('Không tìm thấy sheet Users.');
  const rows = users.getDataRange().getValues();
  if (rows.length > 1) {
    const values = rows.slice(1).map(function(row) {
      const name = String(row[0] || '').trim().toLowerCase();
      const names = packages.filter(function(pkg) {
        return pkg.isActive && (pkg.autoRenew !== false || !pkg.endsAt || String(pkg.endsAt) >= today) && (pkg.members || []).some(function(member) { return String(member).trim().toLowerCase() === name; });
      }).map(function(pkg) { return pkg.packageName; });
      return [name ? names.join(', ') : row[4] || ''];
    });
    users.getRange(2, 5, values.length, 1).setValues(values);
  }
  SpreadsheetApp.flush();
  return { status: 'success', message: 'Đã đồng bộ danh mục gói và thành viên.' };
}

function aiSaveReminderSchedule(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const config = getAppConfig();
    const period = (config.ai_periods || []).find(function(p) { return p.id === payload.period_id; });
    if (!period) throw new Error('Không tìm thấy đợt thu.');
    const input = payload.schedule || {};
    const date = String(input.scheduledDate || '');
    const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    const parsed = new Date(date + 'T00:00:00Z');
    if (input.enabled) {
      if (period.status === 'CLOSED') throw new Error('Đợt đã đóng. Mở lại đợt trước khi đặt lịch.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || date < today) throw new Error('Chọn ngày nhắc hợp lệ từ hôm nay trở đi.');
      if (!input.notifyMembers && !input.notifyAdmin) throw new Error('Chọn ít nhất một nhóm nhận nhắc.');
      // The owner-installed daily trigger already exists. Web-app calls must not inspect/create triggers.
    }
    const schedules = config.ai_auto_reminders || {};
    const previous = schedules[period.id];
    const sameDate = previous && previous.scheduledDate === date;
    schedules[period.id] = {
      periodId: period.id, scheduleId: sameDate ? previous.scheduleId : generateAiId('REMIND'),
      enabled: Boolean(input.enabled), scheduledDate: date,
      notifyMembers: Boolean(input.notifyMembers), notifyAdmin: Boolean(input.notifyAdmin),
      customNote: String(input.customNote || '').trim(),
      state: sameDate ? previous.state : 'SCHEDULED',
      lastTriggeredDate: sameDate ? previous.lastTriggeredDate || '' : '',
      lastTriggeredResult: sameDate ? previous.lastTriggeredResult || '' : ''
    };
    const result = saveAppConfig('ai_auto_reminders', schedules);
    if (!result.success) throw new Error(result.message);
    SpreadsheetApp.flush();
    return { status: 'success', schedule: schedules[period.id] };
  } finally { lock.releaseLock(); }
}

function aiRunReminderOnce(periodId, force) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const config = getAppConfig();
    const schedules = config.ai_auto_reminders || {};
    const schedule = schedules[periodId];
    const period = (config.ai_periods || []).find(function(p) { return p.id === periodId; });
    const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    if (!schedule || !schedule.enabled || !period || period.status === 'CLOSED') return { status: 'success', message: 'Lịch đang tắt hoặc đợt đã đóng.' };
    if (schedule.state !== 'SCHEDULED') return { status: 'success', message: 'Lịch này đã được xử lý; không gửi lặp lại.' };
    if (!force && today < schedule.scheduledDate) return { status: 'success', message: 'Chưa đến ngày nhắc.' };
    const payments = getAiFundData().payments || [];
    const usersSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USERS);
    const users = usersSheet ? usersSheet.getDataRange().getValues().slice(1) : [];
    const members = Array.isArray(period.members) ? period.members : users.filter(function(row) { return parseUserAiFlag(row[4]).required; }).map(function(row) { return String(row[0]).trim(); });
    const normalize = function(value) { return String(value || '').trim().toLowerCase(); };
    const unpaid = members.filter(function(name) {
      return !payments.some(function(payment) { return normalizeAiMonthCompare(payment.month_label) === normalizeAiMonthCompare(period.monthLabel) && normalize(payment.member_name) === normalize(name) && (payment.status === 'PAID' || payment.status === 'PENDING'); });
    }).map(function(name) {
      const amountKey = Object.keys(period.memberAmounts || {}).find(function(key) { return normalize(key) === normalize(name); });
      return { name: name, email: getUserEmailByName(name), amount: amountKey ? Number(period.memberAmounts[amountKey]) : Number(period.defaultAmount) || 0, package_name: period.defaultPackage };
    }).filter(function(member) { return member.amount > 0; });
    // Claim durably before any mail side effect. A timeout must never cause an automatic duplicate.
    schedule.state = 'SENDING';
    schedule.lastTriggeredDate = today;
    schedule.lastTriggeredResult = 'Đang xử lý lần nhắc duy nhất.';
    let saved = saveAppConfig('ai_auto_reminders', schedules);
    if (!saved.success) throw new Error(saved.message);
    SpreadsheetApp.flush();
    try {
      let sent = 0;
      let failed = 0;
      if (schedule.notifyMembers && unpaid.length) {
        const bank = config.ai_bank_settings || {};
        const result = aiSendReminder({ recipients: unpaid, month_label: period.monthLabel, due_date: period.dueDate || '', bank_code: !bank.bankCode || bank.bankCode === 'MOMO' ? '971025' : bank.bankCode, bank_name: bank.bankName || 'Ví MoMo', account_number: bank.accountNumber || '0796989703', account_name: bank.accountName || 'NGUYEN DUC MINH', custom_note: schedule.customNote, portal_url: bank.portalUrl || '' });
        sent += result.sent_count || 0;
        failed += (result.failed || []).length;
      }
      if (schedule.notifyAdmin && unpaid.length) {
        const admins = getAdminEmails(false);
        if (admins.length) {
          const html = '<div style="font-family:Arial"><h2>Quỹ AI · ' + escapeHtmlGAS(period.monthLabel) + '</h2><p>Còn ' + unpaid.length + ' thành viên chưa đóng:</p><ul>' + unpaid.map(function(member) { return '<li>' + escapeHtmlGAS(member.name) + ' · ' + formatVndGAS(member.amount) + '</li>'; }).join('') + '</ul><p>Đây là lần nhắc duy nhất của lịch đã đặt.</p></div>';
          const result = sendHtmlEmailSafe(admins.join(','), '[Quỹ AI] Báo cáo đợt ' + period.monthLabel, 'Chưa đóng: ' + unpaid.map(function(member) { return member.name; }).join(', '), html, 'Trung tâm Nội Dung - Quỹ AI');
          if (result === 'sent') sent++; else failed++;
        } else failed++;
      }
      schedule.state = failed ? 'ERROR' : 'SENT';
      schedule.lastTriggeredResult = unpaid.length ? ('Đã gửi ' + sent + ' email' + (failed ? '; ' + failed + ' lỗi. Không tự gửi lại để tránh trùng.' : '. Không lặp lại hằng ngày.')) : 'Không còn thành viên cần nhắc; hoàn tất lịch.';
    } catch (error) {
      schedule.state = 'ERROR';
      schedule.lastTriggeredResult = 'Lỗi gửi nhắc. Không tự gửi lại để tránh trùng: ' + error.message;
    }
    saved = saveAppConfig('ai_auto_reminders', schedules);
    if (!saved.success) throw new Error(saved.message);
    SpreadsheetApp.flush();
    return { status: schedule.state === 'ERROR' ? 'error' : 'success', message: schedule.lastTriggeredResult };
  } finally { lock.releaseLock(); }
}

function checkAndNotifyUnpaidAiFund() {
  let renewed = 0;
  try { renewed = aiCreateRenewalPeriods().created; } catch (error) { Logger.log('Lỗi tạo đợt gia hạn: ' + error.message); }
  const config = getAppConfig();
  const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  if (renewed || config.ai_package_sync_date !== today) {
    try {
      aiSyncPackageCatalog();
      const result = saveAppConfig('ai_package_sync_date', today);
      if (!result.success) Logger.log(result.message);
    } catch (error) { Logger.log('Chưa đồng bộ gói hết hạn: ' + error.message); }
  }
  const schedules = config.ai_auto_reminders || {};
  Object.keys(schedules).forEach(function(periodId) {
    try { aiRunReminderOnce(periodId, false); } catch (error) { Logger.log('Lỗi nhắc một lần: ' + error.message); }
  });
}

/** Called by the existing daily trigger. Idempotent and independent of payment deadlines. */
function aiCreateRenewalPeriods() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const config = getAppConfig();
    const packages = Array.isArray(config.ai_packages) ? config.ai_packages : (config.ai_package_config ? [config.ai_package_config] : []);
    const periods = config.ai_periods || [];
    const cursors = Object.assign({}, config.ai_next_renewals || {});
    const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    const iso = function(date) { return date.toISOString().slice(0, 10); };
    const valid = function(value) { return /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !isNaN(new Date(value + 'T00:00:00Z').getTime()); };
    const monthly = function(year, month, day) { return iso(new Date(Date.UTC(year, month, Math.min(day, new Date(Date.UTC(year, month + 1, 0)).getUTCDate())))); };
    const nextMonth = function(date, day) { const d = new Date(date + 'T00:00:00Z'); return monthly(d.getUTCFullYear(), d.getUTCMonth() + 1, day); };
    const nextDay = function(date, offset) { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + offset); return iso(d); };
    let created = 0;
    let changedPackages = false;
    packages.forEach(function(pkg) {
      if (!pkg.isActive || pkg.autoRenew === false || !pkg.members || !pkg.members.length || !(Number(pkg.monthlyCost) > 0)) return;
      const match = String(pkg.renewalDay || '').trim().match(/^(?:ngày\s*)?(\d{1,2})$/i);
      const day = match ? Number(match[1]) : 0;
      if (day < 1 || day > 31) return;
      const belongs = function(period) { return period.packageId ? period.packageId === pkg.id : period.defaultPackage === pkg.packageName; };
      const related = periods.filter(belongs);
      let next = cursors[pkg.id];
      if (!valid(next)) {
        const ends = related.map(function(p) { return p.packageEndsAt; }).filter(valid).sort();
        const end = ends.length ? ends[ends.length - 1] : pkg.endsAt;
        if (valid(end)) {
          const after = nextDay(end, 1);
          const d = new Date(after + 'T00:00:00Z');
          next = monthly(d.getUTCFullYear(), d.getUTCMonth(), day);
          if (next < after) next = nextMonth(next, day);
        } else {
          const months = related.map(function(p) { const m = String(p.monthLabel).match(/(?:^|\D)(\d{1,2})[/-](\d{4})(?:$|\D)/); return m ? m[2] + '-' + String(Number(m[1])).padStart(2, '0') : ''; }).filter(Boolean).sort();
          const d = new Date((months.length ? months[months.length - 1] : today.slice(0, 7)) + '-01T00:00:00Z');
          next = monthly(d.getUTCFullYear(), d.getUTCMonth() + (months.length ? 1 : 0), day);
          if (!months.length && next < today) next = nextMonth(next, day);
        }
      }
      // Limit catch-up per invocation; the cursor continues next run for very old subscriptions.
      for (let i = 0; i < 12 && next <= today; i++) {
        const date = new Date(next + 'T00:00:00Z');
        const month = date.getUTCMonth() + 1;
        const year = date.getUTCFullYear();
        const end = nextDay(nextMonth(next, day), -1);
        const id = 'AUTO_' + pkg.id + '_' + next;
        const existing = periods.some(function(p) {
          if (p.id === id) return true;
          if (!belongs(p)) return false;
          if (p.renewalDate) return p.renewalDate === next;
          const m = String(p.monthLabel).match(/(?:^|\D)(\d{1,2})[/-](\d{4})(?:$|\D)/);
          return m && Number(m[1]) === month && Number(m[2]) === year;
        });
        if (!existing) {
          const amounts = {};
          const share = Math.round(Number(pkg.monthlyCost) / pkg.members.length);
          pkg.members.forEach(function(name) { amounts[name] = pkg.splitMode === 'CUSTOM' && pkg.customAmounts && pkg.customAmounts[name] !== undefined ? Math.max(0, Number(pkg.customAmounts[name]) || 0) : share; });
          let label = pkg.packageName + ' — ' + month + '/' + year;
          const base = label;
          for (let suffix = 2; periods.some(function(p) { return normalizeAiMonthCompare(p.monthLabel) === normalizeAiMonthCompare(label); }); suffix++) label = base + ' (' + suffix + ')';
          periods.unshift({ id: id, packageId: pkg.id, renewalDate: next, monthLabel: label, defaultPackage: pkg.packageName, packageCost: Number(pkg.monthlyCost), defaultAmount: Math.round(Object.keys(amounts).reduce(function(sum, name) { return sum + amounts[name]; }, 0) / pkg.members.length), members: pkg.members.slice(), memberAmounts: amounts, splitMode: pkg.splitMode || 'EQUAL', renewalDay: pkg.renewalDay, packageEndsAt: end, dueDate: iso(new Date(Date.UTC(year, month, 0))), status: 'OPEN', createdAt: new Date().toISOString(), createdBy: 'Tự động gia hạn', note: 'Tự tạo theo ngày gia hạn; hạn đóng không quyết định việc tạo kỳ mới.' });
          created++;
        }
        if (!pkg.endsAt || pkg.endsAt < end) { pkg.endsAt = end; changedPackages = true; }
        next = nextMonth(next, day);
      }
      cursors[pkg.id] = next;
    });
    const save = function(key, value) { const result = saveAppConfig(key, value); if (!result.success) throw new Error(result.message); };
    // Persist periods first. If a later write fails, deterministic IDs prevent duplicates on retry.
    if (created) save('ai_periods', periods);
    if (changedPackages) save(Array.isArray(config.ai_packages) ? 'ai_packages' : 'ai_package_config', Array.isArray(config.ai_packages) ? packages : packages[0]);
    if (JSON.stringify(cursors) !== JSON.stringify(config.ai_next_renewals || {})) save('ai_next_renewals', cursors);
    SpreadsheetApp.flush();
    return { status: 'success', created: created };
  } finally { lock.releaseLock(); }
}
