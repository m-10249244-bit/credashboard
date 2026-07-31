export interface Customer {
  id: string;
  name: string;
  icNumber: string;
  phoneNumber: string;
  code: string; // CN-2026-0001 format
  icImage: string; // Primary IC image (URL or base64)
  proofImage: string; // Primary proof image (URL or base64)
  icImages?: string[]; // All IC images (up to 2)
  proofImages?: string[]; // All proof images (up to 5)
  startDate: string;
  endDate: string;
  active: boolean; // instead of deleting, toggle active/inactive
  guarantorName: string;
  guarantorIcNumber: string;
  guarantorPhoneNumber: string;
  guarantorRelation: string;
}

export type InterestType = 'flat' | 'monthly';
export type PaymentAdjustmentMode = 'equal' | 'early_heavy';

export interface InstallmentPlanInput {
  principalAmount: number;
  months: number;
  interestType: InterestType;
  interestRatePercent: number;
  serviceFeeType: 'percent' | 'fixed';
  serviceFeeValue: number;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  penaltyFeeAmount: number; // Applied if not finished by end date
  latePaymentFeeType: 'daily' | 'fixed_percent';
  latePaymentFeeValue: number; // e.g., RM 5/day or 2% fixed
  adjustmentMode: PaymentAdjustmentMode;
  downpaymentPercent?: number;
  // Monthly auto service fee (月度服务费)
  monthlyServiceFeeEnabled?: boolean;
  monthlyServiceFeeAmount?: number; // RM 5 or RM 10
  // Subsidiary company guarantor monthly fee (副公司担保人月费)
  subsidiaryGuarantorEnabled?: boolean;
  subsidiaryGuarantorName?: string;
  subsidiaryGuarantorFeeAmount?: number; // RM 5–100
}

export interface RepaymentInstallment {
  monthNumber: number;
  dueDate: string;
  amount: number;
  principalShare: number;
  interestShare: number;
  serviceFeeShare: number;
  balance: number;
  status: 'Paid' | 'Unpaid' | 'Overdue';
  overdueDays: number;
  lateFeeCharged: number;
  paidDate?: string;
  paidAmount?: number; // Repaid partially so far in that month
}

export interface ExtraFeeItem {
  id: string;
  amount: number;
  reason: string;
  date: string;
  evidenceImages?: string[]; // Proof/receipt images backing this charge (up to 5)
  paid?: boolean; // Whether this surcharge/extra fee has been settled by the customer
  paidDate?: string; // Date it was marked as paid
  paidAmount?: number; // How much has been paid toward this extra fee (for partial)
}

export interface EvidenceTimelineEntry {
  id: string;
  date: string; // Event date, freely set by admin
  title: string; // Short heading, written by admin
  note: string; // Free-text explanation, written by admin
  images?: string[]; // Attached evidence/proof images (up to 5)
  createdAt: string;
  color?: string; // Custom marker/accent color chosen by admin (hex), e.g. "#f43f5e"
}

export interface EarlyTermination {
  id: string;
  triggeredDate: string;
  paymentDeadline: string; // triggeredDate + 2 days
  overdueCharge: number;   // Fixed RM 360
  remainingPrincipal: number;
  accruedInterest: number;
  unexpiredInterest: number;
  totalSettlement: number;
  paid: boolean;
  paidDate?: string;
  notes?: string;
}

export interface InstallmentPlan {
  id: string;
  customerId: string;
  input: InstallmentPlanInput;
  finalPayable: number;
  totalInterest: number;
  totalServiceFee: number;
  totalDiscount: number;
  schedule: RepaymentInstallment[];
  createdAt: string;
  extraFees?: ExtraFeeItem[]; // Extra custom added fees
  evidenceTimeline?: EvidenceTimelineEntry[]; // Manually written evidence/case timeline entries
  earlyTermination?: EarlyTermination | null; // Early termination record
  monthlyServiceFeePaidTotal?: number; // Running total paid for monthly service fee
  subsidiaryGuarantorPaidTotal?: number; // Running total paid for subsidiary guarantor fee
  deposits?: CustomerDeposit[]; // Customer savings deposits held by lender
  depositUsedTotal?: number; // Running total of deposit balance used for payments
}

export interface CustomerDeposit {
  id: string;
  date: string;
  amount: number;
  notes?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userRole: 'Admin' | 'Staff' | 'Viewer';
  userEmail: string;
  action: string;
  details: string;
}

export type UserRole = 'Admin' | 'Staff' | 'Viewer';
