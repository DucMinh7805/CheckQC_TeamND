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
    const available = pkg.isActive && (!pkg.endsAt || String(pkg.endsAt) >= today);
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
        return pkg.isActive && (!pkg.endsAt || String(pkg.endsAt) >= today) && (pkg.members || []).some(function(member) { return String(member).trim().toLowerCase() === name; });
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
      const exists = ScriptApp.getProjectTriggers().some(function(trigger) { return trigger.getHandlerFunction() === 'checkAndNotifyUnpaidAiFund'; });
      if (!exists) ScriptApp.newTrigger('checkAndNotifyUnpaidAiFund').timeBased().atHour(8).everyDays(1).inTimezone('Asia/Ho_Chi_Minh').create();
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
  const config = getAppConfig();
  const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  if (config.ai_package_sync_date !== today) {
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
