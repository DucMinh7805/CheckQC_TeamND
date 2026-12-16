export type UserRole = 'WORKER' | 'QC' | 'ADMIN';

export interface User {
  row_index?: number;
  name: string;
  email: string;
  pass: string;
  password?: string;
  role: UserRole | string;
  ai_required?: boolean;
  ai_package?: string;
}

export interface TaskItem {
  row_index: number;
  "ID/ tháng"?: string;
  "ID/tháng"?: string;
  "Thời gian"?: string;
  "Tên đề"?: string;
  "Ai làm"?: string;
  "QC"?: string;
  "QC done"?: string | boolean;
  "Link sản phẩm"?: string;
  "Minh chứng"?: string;
  "Lỗi lần 1"?: string;
  "Lỗi lần 2"?: string;
  "Lỗi lần 3"?: string;
  "Nội Dung Phản hồi"?: string;
  "Phản hồi của QC"?: string;
  "Note"?: string;
  "Số câu"?: string | number;
  [key: string]: string | number | boolean | undefined;
}

export type StatusCode = 'PASS' | 'WRONG' | 'ERROR' | 'PENDING';

export interface StatusObj {
  code: StatusCode;
  label: string;
  style: string;
  iconName: 'CheckCircle2' | 'XCircle' | 'AlertTriangle' | 'Clock';
}

export type TabFilterType = 'ALL' | 'PENDING' | 'ERROR' | 'WRONG' | 'PASS';

export type AdvancedFilterType = 'ALL' | 'MY_TASKS' | 'MULTI_ERROR' | 'PENDING_3_DAYS';

export type ThemeAccent = 'blue' | 'indigo' | 'purple' | 'emerald' | 'rose' | 'amber';

export interface CreateTaskPayload {
  action: 'create';
  id_thang: string;
  task_title: string;
  so_cau: number | string;
  worker_name: string;
  worker_email?: string;
  qc_name: string;
  qc_done: string;
  link_sp: string;
  minh_chung: string;
  loi_1: string;
  loi_2: string;
  loi_3: string;
  nd_phan_hoi: string;
  note: string;
  send_email?: boolean;
}

export interface SaveTaskPayload {
  row_index: number;
  id_thang?: string;
  task_title?: string;
  so_cau?: number | string;
  worker_name?: string;
  worker_email?: string;
  qc_name?: string;
  link_sp?: string;
  minh_chung?: string;
  loi_1?: string;
  loi_2?: string;
  loi_3?: string;
  nd_phan_hoi?: string;
  qc_phan_hoi?: string;
  note?: string;
  send_email?: boolean;
  should_notify?: boolean;
  sender_role?: string;
  sender_name?: string;
}

export interface UpdateStatusPayload {
  row_index: number;
  qc_done: '✅' | '❌' | string;
  task_title?: string;
  worker_name?: string;
  worker_email?: string;
  qc_name?: string;
  loi_1?: string;
  loi_2?: string;
  loi_3?: string;
  send_email?: boolean;
  should_notify?: boolean;
  sender_role?: string;
  sender_name?: string;
}

export interface WorkerStatItem {
  workerName: string;
  totalTasks: number;
  totalQuestions: number;
  passCount: number;
  errorCount: number;
  wrongCount: number;
  pendingCount: number;
  loi1Count: number;
  loi2Count: number;
  loi3Count: number;
  totalErrors: number;
  passRate: number;
}

export interface QCStatItem {
  qcName: string;
  totalCheckedTasks: number;
  totalQuestionsChecked: number;
  totalErrorsFound: number;
  totalPassed: number;
  passRate: number;
}

export interface AppNotification {
  id: string;
  rowIndex: number;
  taskTitle: string;
  sender: string;
  senderLabel?: string;
  type: 'ERROR' | 'PASS' | 'WRONG' | 'FEEDBACK' | 'NEW_TASK';
  title: string;
  message: string;
  time: string;
  isRead: boolean;
}

// Kiểu dữ liệu phân công đề theo tháng (Sheet 2)
export interface MonthlyAssignmentItem {
  month: string;
  task_title: string;
  so_cau: number;
  nd_done: boolean;
  worker_name: string;
  qc_name: string;
  qc_done: boolean;
  link_sp?: string;
  link_de?: string;
  note?: string;
  leader_check?: string;
}

export type MonthlyAssignmentsMap = Record<string, MonthlyAssignmentItem[]>;

export interface ExtractedLinkItem {
  title: string;
  url: string;
  text?: string;
  raw?: string;
}

export interface TabCounts {
  ALL: number;
  PENDING: number;
  ERROR: number;
  WRONG: number;
  PASS: number;
}

export interface DashboardStats {
  total: number;
  pass: number;
  error: number;
  wrong: number;
  pending: number;
  totalQuestions: number;
  totalLoi1: number;
  totalLoi2: number;
  totalLoi3: number;
  multiErrorCount: number;
  pending3DaysCount: number;
}

export interface QcPersonalStats {
  totalTasks: number;
  totalQuestions: number;
  totalErrorsFound: number;
  totalPassed: number;
  tasksList: TaskItem[];
}

export interface TeamQuestionTotals {
  totalTasks: number;
  totalAssignedQuestions: number;
  totalCheckedQuestions: number;
  completionRate: number;
}

export interface QCQuestionStatItem {
  qcName: string;
  totalAssignedTasks: number;
  totalAssignedQuestions: number;
  totalCheckedQuestions: number;
  completionRate: number;
  tasksList: MonthlyAssignmentItem[];
  checkedTasks?: number;
  checkedQuestions?: number;
  pendingTasks?: number;
  pendingQuestions?: number;
  progressPercentage?: number;
}

export interface QcSalaryStatItem {
  qcName: string;
  role: string;
  doneTasksCount: number;
  doneQuestionsCount: number;
  totalErrorsChecked: number;
  tasksList: MonthlyAssignmentItem[];
}

export interface DeleteTaskPayload {
  row_index: number;
  task_title?: string;
  id_thang?: string;
  so_cau?: string | number;
  worker_name?: string;
  qc_name?: string;
  deleted_by_name?: string;
  deleted_by_role?: string;
  deleted_by_email?: string;
  deleted_at?: string;
}

// ============================================================================
// MODULE QUỸ AI (AI FUND)
// ============================================================================

export type AiPaymentStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'REJECTED';

export interface AiPaymentRecord {
  row_index?: number;
  id: string;
  month_label: string;
  member_name: string;
  member_email?: string;
  package_name: string;
  amount: number;
  status: AiPaymentStatus | string;
  drive_url?: string;
  drive_file_id?: string;
  submitted_at?: string;
  approved_by?: string;
  approved_at?: string;
  receipt_status?: string;
  note?: string;
}

export interface AiSourceItem {
  row_index?: number;
  id: string;
  name: string;
  owner: string;
  monthly_cost: number;
  slots: number;
  renewal_date?: string;
  status: string;
  note?: string;
}

export interface AiFundData {
  payments: AiPaymentRecord[];
  sources: AiSourceItem[];
}

export type AiSplitMode = 'EQUAL' | 'CUSTOM';

export interface AiPackageConfig {
  autoRenew?: boolean;
  id: string;
  packageName: string;
  monthlyCost: number;
  owner: string;
  renewalDay: string;
  endsAt?: string; // Ngày kết thúc gói do Admin đặt
  splitMode: AiSplitMode;
  members: string[];
  customAmounts: Record<string, number>;
  isActive: boolean;
}

export interface AiBillingPeriod {
  renewalDate?: string;
  packageId?: string;
  id: string;
  monthLabel: string; // VD: "12/2026" do Leader nhập
  defaultAmount: number;
  defaultPackage: string;
  packageCost?: number;
  packageEndsAt?: string;
  renewalDay?: string;
  splitMode?: AiSplitMode;
  dueDate?: string; // YYYY-MM-DD
  members?: string[]; // Danh sách tên thành viên cần đóng đợt này
  memberAmounts?: Record<string, number>; // Số tiền chốt riêng từng thành viên
  status: 'OPEN' | 'CLOSED';
  createdAt: string;
  createdBy?: string;
  note?: string;
}

export interface AiBankSettings {
  bankCode: string; // VD: "MOMO" hoặc "MB"
  bankName: string;
  accountNumber: string;
  accountName: string;
  defaultAmount: number;
  portalUrl?: string;
  rawQrTemplate?: string;
}

export interface AiAutoReminderSchedule {
  periodId?: string;
  scheduleId?: string;
  state?: 'SCHEDULED' | 'SENDING' | 'SENT' | 'ERROR';
  enabled: boolean;
  scheduledDate: string; // YYYY-MM-DD do Admin chốt cụ thể
  notifyMembers: boolean;
  notifyAdmin: boolean;
  customNote?: string;
  lastTriggeredDate?: string;
  lastTriggeredResult?: string;
}

export interface AppConfigMap {
  nd_salary_rates?: {
    mcqCopy: number;
    mcqGo: number;
    deToiKhan: number;
    th: number;
    aiCreate: number;
    copyGt: number;
    goGt: number;
  };
  qc_salary_rate_question?: number;
  qc_salary_rate_error?: number;
  ai_periods?: AiBillingPeriod[];
  ai_bank_settings?: Partial<AiBankSettings>;
  ai_package_config?: AiPackageConfig;
  ai_packages?: AiPackageConfig[];
  ai_auto_reminder?: AiAutoReminderSchedule;
  ai_auto_reminders?: Record<string, AiAutoReminderSchedule>;
  [key: string]: unknown;
}




