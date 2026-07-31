import React, { useState, useRef } from 'react';
import { Customer, InstallmentPlan, RepaymentInstallment, UserRole, ExtraFeeItem, EarlyTermination } from '../types';
import { formatRM, calcRecurringFeeMonthsElapsed } from '../utils/calc';
import { 
  CheckCircle, AlertTriangle, Receipt, DollarSign, Calendar, Clock, Lock, Plus, X, 
  Sparkles, CheckCircle2, ChevronRight, Coins, ShieldCheck, Ticket, ImagePlus, Eye, FileText,
  RefreshCw, Scissors, TrendingDown
} from 'lucide-react';
import { ReceiptPDF } from './ReceiptPDF';
import { ExtraFeeReceiptPDF } from './ExtraFeeReceiptPDF';
import { EarlyTerminationPDF } from './EarlyTerminationPDF';
import { RecurringFeePDF } from './RecurringFeePDF';

interface RepaymentScheduleProps {
  customer: Customer;
  plan: InstallmentPlan;
  evaluatedSchedule: RepaymentInstallment[];
  simulatedStats: {
    totalLateFees: number;
    hasOverdue: boolean;
    overallPenaltyApplied: boolean;
    overallPenaltyAmount: number;
    overallFinalAmount: number;
  };
  sessionDate: string;
  onUpdateInstallmentPaidAmount: (monthNumber: number, paidAmt: number) => void;
  onAddExtraFee: (amount: number, reason: string, evidenceImages: string[]) => void;
  onToggleExtraFeePaid?: (feeId: string, paidAmount?: number) => void;
  onUpdateRecurringFeePaid?: (type: 'service_fee' | 'guarantor_fee', newTotal: number) => void;
  onTriggerEarlyTermination?: (termination: Omit<EarlyTermination, 'id' | 'paid' | 'paidDate'>) => void;
  onMarkEarlyTerminationPaid?: () => void;
  role: UserRole;
  headerCompanyName?: string;
  headerCompanyPhone?: string;
  logoUrl?: string;
}

export const RepaymentScheduleTable: React.FC<RepaymentScheduleProps> = ({
  customer,
  plan,
  evaluatedSchedule,
  simulatedStats,
  sessionDate,
  onUpdateInstallmentPaidAmount,
  onAddExtraFee,
  onToggleExtraFeePaid,
  onUpdateRecurringFeePaid,
  onTriggerEarlyTermination,
  onMarkEarlyTerminationPaid,
  role,
  headerCompanyName,
  headerCompanyPhone,
  logoUrl,
}) => {
  const isReadOnly = role === 'Viewer';
  const canModifyPayments = role !== 'Viewer';

  // Modal control states
  const [activePaymentModalMonth, setActivePaymentModalMonth] = useState<number | null>(null);
  const [depositAmountInput, setDepositAmountInput] = useState<string>('');
  
  const [showExtraFeeModal, setShowExtraFeeModal] = useState<boolean>(false);
  const [extraFeeAmount, setExtraFeeAmount] = useState<string>('');
  const [extraFeeReason, setExtraFeeReason] = useState<string>('');
  const [extraFeeEvidenceImages, setExtraFeeEvidenceImages] = useState<string[]>([]);
  const evidenceFileInputRef = useRef<HTMLInputElement>(null);

  // Extra fee payment tracking
  const [showExtraFeePayModal, setShowExtraFeePayModal] = useState<string | null>(null); // fee id
  const [extraFeePayAmount, setExtraFeePayAmount] = useState<string>('');

  const [errorText, setErrorText] = useState<string>('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [receiptMonth, setReceiptMonth] = useState<number | null>(null);
  const [extraFeeReceiptId, setExtraFeeReceiptId] = useState<string | null>(null);
  const [showRecurringPDF, setShowRecurringPDF] = useState<'service_fee' | 'guarantor_fee' | null>(null);
  const [showEarlyTermPDF, setShowEarlyTermPDF] = useState<boolean>(false);

  // Early termination modal
  const [showEarlyTermModal, setShowEarlyTermModal] = useState<boolean>(false);
  const [earlyTermData, setEarlyTermData] = useState<Omit<EarlyTermination, 'id' | 'paid' | 'paidDate'> | null>(null);

  // Recurring fee payment modals
  const [showRecurringPayModal, setShowRecurringPayModal] = useState<'service_fee' | 'guarantor_fee' | null>(null);
  const [recurringPayAmount, setRecurringPayAmount] = useState<string>('');

  // Totals
  const totalPaid = evaluatedSchedule.reduce((sum, inst) => sum + (inst.paidAmount || 0), 0);
  const totalOutstanding = evaluatedSchedule.reduce((sum, inst) => {
    const totalDue = inst.amount + inst.lateFeeCharged;
    return sum + Math.max(0, totalDue - (inst.paidAmount || 0));
  }, 0);

  // Extra fees totals
  const extraFeesTotal = (plan.extraFees || []).reduce((sum, f) => sum + f.amount, 0);
  const extraFeesPaid = (plan.extraFees || []).reduce((sum, f) => sum + (f.paidAmount ?? (f.paid ? f.amount : 0)), 0);
  const extraFeesOutstanding = Math.max(0, extraFeesTotal - extraFeesPaid);

  // Recurring fee calculations
  const monthsElapsed = calcRecurringFeeMonthsElapsed(plan, sessionDate);
  const msfEnabled = plan.input.monthlyServiceFeeEnabled;
  const msfAmount = plan.input.monthlyServiceFeeAmount ?? 0;
  const msfAccrued = msfEnabled ? monthsElapsed * msfAmount : 0;
  const msfPaid = plan.monthlyServiceFeePaidTotal ?? 0;
  const msfOutstanding = Math.max(0, msfAccrued - msfPaid);

  const sgfEnabled = plan.input.subsidiaryGuarantorEnabled;
  const sgfAmount = plan.input.subsidiaryGuarantorFeeAmount ?? 0;
  const sgfAccrued = sgfEnabled ? monthsElapsed * sgfAmount : 0;
  const sgfPaid = plan.subsidiaryGuarantorPaidTotal ?? 0;
  const sgfOutstanding = Math.max(0, sgfAccrued - sgfPaid);

  const handleOpenPaymentModal = (monthNumber: number) => {
    const target = evaluatedSchedule.find(i => i.monthNumber === monthNumber);
    if (!target) return;
    setActivePaymentModalMonth(monthNumber);
    const remainingDue = (target.amount + target.lateFeeCharged) - (target.paidAmount || 0);
    setDepositAmountInput(remainingDue.toFixed(2));
    setErrorText('');
  };

  const handleSavePayment = () => {
    if (activePaymentModalMonth === null) return;
    const amount = parseFloat(depositAmountInput);
    if (isNaN(amount) || amount < 0) {
      setErrorText('Please specify a positive numerical payment.');
      return;
    }
    onUpdateInstallmentPaidAmount(activePaymentModalMonth, amount);
    setActivePaymentModalMonth(null);
    setDepositAmountInput('');
  };

  const handleSaveExtraFee = () => {
    const amount = parseFloat(extraFeeAmount);
    if (isNaN(amount) || amount <= 0) { setErrorText('Please specify a positive extra fee amount.'); return; }
    if (!extraFeeReason.trim()) { setErrorText('Please provide a reason or billing category.'); return; }
    onAddExtraFee(amount, extraFeeReason.trim(), extraFeeEvidenceImages);
    setExtraFeeAmount('');
    setExtraFeeReason('');
    setExtraFeeEvidenceImages([]);
    setShowExtraFeeModal(false);
    setErrorText('');
  };

  const handleExtraFeePaySave = () => {
    if (!showExtraFeePayModal || !onToggleExtraFeePaid) return;
    const fee = (plan.extraFees || []).find(f => f.id === showExtraFeePayModal);
    if (!fee) return;
    const amount = parseFloat(extraFeePayAmount);
    if (isNaN(amount) || amount <= 0) { setErrorText('Enter a valid payment amount.'); return; }
    const totalPaidSoFar = (fee.paidAmount ?? (fee.paid ? fee.amount : 0)) + amount;
    onToggleExtraFeePaid(fee.id, Math.min(totalPaidSoFar, fee.amount));
    setShowExtraFeePayModal(null);
    setExtraFeePayAmount('');
    setErrorText('');
  };

  const handleSaveRecurringPay = () => {
    if (!showRecurringPayModal || !onUpdateRecurringFeePaid) return;
    const amount = parseFloat(recurringPayAmount);
    if (isNaN(amount) || amount <= 0) { setErrorText('Enter a valid payment amount.'); return; }
    const current = showRecurringPayModal === 'service_fee' ? msfPaid : sgfPaid;
    onUpdateRecurringFeePaid(showRecurringPayModal, current + amount);
    setShowRecurringPayModal(null);
    setRecurringPayAmount('');
    setErrorText('');
  };

  const handleEvidenceFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).slice(0, 5 - extraFeeEvidenceImages.length).forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setExtraFeeEvidenceImages(prev => prev.length >= 5 ? prev : [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
    if (evidenceFileInputRef.current) evidenceFileInputRef.current.value = '';
  };

  return (
    <div id="repayment-schedule" className="bg-white/80 backdrop-blur-md rounded-3xl border border-slate-200/50 p-6 soft-card-shadow relative">
      
      {/* Header Info */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-100 pb-5 mb-6">
        <div className="text-left">
          <h3 className="text-sm font-semibold text-slate-800 tracking-tight flex items-center gap-2">
            <Coins className="w-4 h-4 text-slate-400" />
            <span>Repayment Schedule Ledger</span>
          </h3>
          <p className="text-[11.5px] text-slate-500 mt-1 font-sans font-light">
            Real-time balance sheet for {customer.name} ({customer.code})
          </p>
        </div>
        <div className="flex flex-wrap gap-2 mt-4 md:mt-0 font-sans">
          {!plan.earlyTermination && (
            <button
              onClick={() => {
                if (isReadOnly || !onTriggerEarlyTermination) return;
                // Import and calculate inline via dynamic calc
                import('../utils/calc').then(({ calculateEarlyTermination }) => {
                  const data = calculateEarlyTermination(plan, sessionDate);
                  setEarlyTermData(data);
                  setShowEarlyTermModal(true);
                });
              }}
              disabled={isReadOnly || !onTriggerEarlyTermination}
              className={`px-4 py-2 rounded-xl text-xs font-medium border border-rose-200/85 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer flex items-center gap-1.5 transition-all hover:-translate-y-0.5 ${isReadOnly ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <Scissors className="w-4 h-4" />
              <span>Early Termination (提前结束)</span>
            </button>
          )}
          <button
            onClick={() => !isReadOnly && setShowExtraFeeModal(true)}
            disabled={isReadOnly}
            className={`px-4 py-2 rounded-xl text-xs font-medium border border-amber-200/85 bg-[#fffaf0]/85 hover:bg-amber-100/50 text-amber-700 cursor-pointer flex items-center gap-1.5 transition-all hover:-translate-y-0.5 ${isReadOnly ? 'opacity-50 cursor-not-allowed' : 'soft-button-shadow'}`}
          >
            <Plus className="w-4 h-4" />
            <span>Add Extra Fee (加收费用)</span>
          </button>
        </div>
      </div>

      {/* Summary Panels */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-6">
        <div className="p-5 bg-teal-50/15 border border-teal-150/70 rounded-2xl text-left soft-button-shadow">
          <span className="text-[10px] text-teal-800 block uppercase font-medium tracking-wider">Total Paid (installments)</span>
          <span className="text-2xl font-semibold font-mono text-teal-900 mt-0.5 block">{formatRM(totalPaid)}</span>
          <p className="text-[9px] text-[#2dd4bf]/80 mt-1 uppercase font-semibold font-mono">Real-time Receipts</p>
        </div>
        <div className="p-5 bg-blue-50/15 border border-blue-150/70 rounded-2xl text-left soft-button-shadow">
          <span className="text-[10px] text-blue-800 block uppercase font-medium tracking-wider">Lease Outstanding</span>
          <span className="text-2xl font-semibold font-mono text-blue-900 mt-0.5 block">{formatRM(totalOutstanding)}</span>
          <p className="text-[9px] text-[#60a5fa]/80 mt-1 uppercase font-semibold font-mono">Net remaining due</p>
        </div>
        <div className="p-5 bg-rose-50/15 border border-rose-150/75 rounded-2xl text-left soft-button-shadow">
          <span className="text-[10px] text-rose-800 block uppercase font-medium tracking-wider">Late & Surcharges</span>
          <span className="text-2xl font-semibold font-mono text-rose-900 mt-0.5 block">
            {formatRM(simulatedStats.totalLateFees + simulatedStats.overallPenaltyAmount + extraFeesTotal)}
          </span>
          <p className="text-[9px] text-[#f43f5e]/80 mt-1 uppercase font-semibold font-mono">Breach & Extra items</p>
        </div>
      </div>

      {/* Early Termination Banner (if active) */}
      {plan.earlyTermination && (
        <div className={`mb-6 p-4 rounded-2xl border flex items-start gap-3 ${
          plan.earlyTermination.paid
            ? 'bg-emerald-50 border-emerald-200'
            : 'bg-rose-50/80 border-rose-300 animate-pulse'
        }`}>
          <Scissors className={`w-5 h-5 shrink-0 mt-0.5 ${plan.earlyTermination.paid ? 'text-emerald-500' : 'text-rose-500'}`} />
          <div className="flex-1 text-left">
            <p className={`text-[10px] font-extrabold uppercase tracking-wider ${plan.earlyTermination.paid ? 'text-emerald-700' : 'text-rose-700'}`}>
              {plan.earlyTermination.paid ? '✓ Early Termination — SETTLED' : '🚨 Early Termination — AWAITING PAYMENT'}
            </p>
            <p className={`text-[11px] mt-0.5 ${plan.earlyTermination.paid ? 'text-emerald-700' : 'text-rose-700'}`}>
              Settlement: <strong>{formatRM(plan.earlyTermination.totalSettlement)}</strong>
              {!plan.earlyTermination.paid && <> — Pay by <strong>{plan.earlyTermination.paymentDeadline}</strong> (2 days)</>}
              {plan.earlyTermination.paid && <> — Paid on {plan.earlyTermination.paidDate}</>}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setShowEarlyTermPDF(true)}
              className="px-2.5 py-1 bg-white border border-slate-200 rounded-xl text-[9px] font-bold uppercase text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-1 transition-all">
              <FileText className="w-3 h-3" /> PDF
            </button>
            {!plan.earlyTermination.paid && !isReadOnly && onMarkEarlyTerminationPaid && (
              <button type="button" onClick={onMarkEarlyTerminationPaid}
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[9px] font-bold uppercase cursor-pointer flex items-center gap-1 transition-all">
                <CheckCircle2 className="w-3 h-3" /> Mark Paid
              </button>
            )}
          </div>
        </div>
      )}

      {/* Overdue breach alert */}
      {simulatedStats.overallPenaltyApplied && (
        <div className="mb-6 p-4 bg-rose-100/35 border border-rose-200/55 text-rose-950 rounded-2xl text-xs leading-relaxed flex items-start gap-3 shadow-xs">
          <AlertTriangle className="w-5 h-5 shrink-0 text-rose-500 animate-pulse mt-0.5" />
          <div className="text-left">
            <p className="font-semibold uppercase tracking-wider text-[10px] text-rose-700">🚨 Contract End-Date Breach Surcharge</p>
            <p className="mt-1 font-light text-[11.5px] leading-relaxed">
              Outstanding balances past contract maturity (<strong>{customer.endDate}</strong>).
              Breach penalty of <strong>{formatRM(plan.input.penaltyFeeAmount)}</strong> appended.
            </p>
          </div>
        </div>
      )}

      {/* Extra Fees Section */}
      {plan.extraFees && plan.extraFees.length > 0 && (
        <div className="mb-6 p-4 bg-amber-50/30 rounded-2xl border border-amber-200/50 text-left shadow-xs">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h4 className="text-xs font-semibold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
              <Ticket className="w-4 h-4" /> Extra Fees / 额外费用:
            </h4>
            {/* Auto-calculated summary */}
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="text-slate-500">Total: <strong className="text-amber-800">{formatRM(extraFeesTotal)}</strong></span>
              <span className="text-emerald-600">Paid: <strong>{formatRM(extraFeesPaid)}</strong></span>
              <span className={extraFeesOutstanding > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                Outstanding: <strong>{formatRM(extraFeesOutstanding)}</strong>
              </span>
            </div>
          </div>
          <div className="space-y-2">
            {plan.extraFees.map((f) => {
              const feePaidAmt = f.paidAmount ?? (f.paid ? f.amount : 0);
              const feeOutstanding = Math.max(0, f.amount - feePaidAmt);
              return (
                <div key={f.id} className="py-1.5 border-b border-amber-100/40 last:border-0">
                  <div className="flex justify-between items-center text-xs font-mono flex-wrap gap-y-1">
                    <span className="text-gray-700 font-sans">
                      <strong>{f.reason}</strong> <span className="text-[9px] text-gray-400">({f.date})</span>
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-amber-800">{formatRM(f.amount)}</span>
                      <span className="text-[9px] text-emerald-600 font-semibold">Paid: {formatRM(feePaidAmt)}</span>
                      {feeOutstanding > 0 && <span className="text-[9px] text-rose-600 font-semibold">Due: {formatRM(feeOutstanding)}</span>}
                      
                      {/* Pay button */}
                      {!isReadOnly && feeOutstanding > 0 && (
                        <button type="button"
                          onClick={() => {
                            setShowExtraFeePayModal(f.id);
                            setExtraFeePayAmount(feeOutstanding.toFixed(2));
                            setErrorText('');
                          }}
                          className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border bg-teal-50 border-teal-200 text-teal-700 hover:bg-teal-100 cursor-pointer transition-all">
                          Pay
                        </button>
                      )}

                      {/* Paid / Unpaid toggle */}
                      <button type="button"
                        onClick={() => onToggleExtraFeePaid && !isReadOnly && onToggleExtraFeePaid(f.id)}
                        disabled={isReadOnly || !onToggleExtraFeePaid}
                        title={f.paid ? `Paid on ${f.paidDate || ''}` : 'Mark as paid'}
                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border transition-all cursor-pointer ${
                          f.paid
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                        } ${isReadOnly ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        {f.paid ? 'Paid' : 'Unpaid'}
                      </button>

                      {/* Receipt PDF */}
                      {feePaidAmt > 0 && (
                        <button type="button" onClick={() => setExtraFeeReceiptId(f.id)}
                          className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100 cursor-pointer flex items-center gap-1 transition-all">
                          <FileText className="w-3 h-3" /> Receipt
                        </button>
                      )}
                    </div>
                  </div>
                  {f.evidenceImages && f.evidenceImages.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <span className="text-[9px] uppercase font-bold text-amber-500 flex items-center gap-1">
                        <Receipt className="w-3 h-3" /> Evidence:
                      </span>
                      {f.evidenceImages.map((img, i) => (
                        <button key={i} type="button" onClick={() => setPreviewImage(img)}
                          className="w-8 h-8 rounded-lg overflow-hidden border border-amber-200 hover:border-amber-400 transition-all cursor-pointer shrink-0">
                          <img src={img} alt={`evidence-${i}`} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recurring Fees Section (Monthly Service Fee + Subsidiary Guarantor) */}
      {(msfEnabled || sgfEnabled) && (
        <div className="mb-6 p-4 bg-blue-50/30 rounded-2xl border border-blue-200/50 text-left shadow-xs">
          <h4 className="text-xs font-semibold text-blue-800 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <RefreshCw className="w-4 h-4" /> Recurring Monthly Fees (每月定期费用)
          </h4>
          <div className="space-y-3">
            {/* Monthly Service Fee */}
            {msfEnabled && (
              <div className="bg-white rounded-xl border border-blue-100 p-3">
                <div className="flex justify-between items-start flex-wrap gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-800">Monthly Auto Service Fee (月度服务费)</p>
                    <p className="text-[10px] text-slate-500">{formatRM(msfAmount)}/month × {monthsElapsed} month(s) elapsed = <strong>{formatRM(msfAccrued)}</strong> accrued</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right text-[10px]">
                      <p className="text-emerald-600 font-semibold">Paid: {formatRM(msfPaid)}</p>
                      <p className={msfOutstanding > 0 ? 'text-rose-600 font-semibold' : 'text-emerald-600 font-semibold'}>
                        Due: {formatRM(msfOutstanding)}
                      </p>
                    </div>
                    {!isReadOnly && msfOutstanding > 0 && onUpdateRecurringFeePaid && (
                      <button type="button"
                        onClick={() => { setShowRecurringPayModal('service_fee'); setRecurringPayAmount(msfOutstanding.toFixed(2)); setErrorText(''); }}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[9.5px] font-bold uppercase cursor-pointer transition-all flex items-center gap-1">
                        <Coins className="w-3 h-3" /> Pay
                      </button>
                    )}
                    <button type="button" onClick={() => setShowRecurringPDF('service_fee')}
                      className="px-3 py-1.5 border border-blue-200 bg-white hover:bg-blue-50 text-blue-700 rounded-xl text-[9.5px] font-bold uppercase cursor-pointer transition-all flex items-center gap-1">
                      <FileText className="w-3 h-3" /> PDF
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Subsidiary Guarantor Fee */}
            {sgfEnabled && (
              <div className="bg-white rounded-xl border border-purple-100 p-3">
                <div className="flex justify-between items-start flex-wrap gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Subsidiary Guarantor Fee — {plan.input.subsidiaryGuarantorName || 'N/A'} (副公司担保费)
                    </p>
                    <p className="text-[10px] text-slate-500">{formatRM(sgfAmount)}/month × {monthsElapsed} month(s) = <strong>{formatRM(sgfAccrued)}</strong> accrued</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right text-[10px]">
                      <p className="text-emerald-600 font-semibold">Paid: {formatRM(sgfPaid)}</p>
                      <p className={sgfOutstanding > 0 ? 'text-rose-600 font-semibold' : 'text-emerald-600 font-semibold'}>
                        Due: {formatRM(sgfOutstanding)}
                      </p>
                    </div>
                    {!isReadOnly && sgfOutstanding > 0 && onUpdateRecurringFeePaid && (
                      <button type="button"
                        onClick={() => { setShowRecurringPayModal('guarantor_fee'); setRecurringPayAmount(sgfOutstanding.toFixed(2)); setErrorText(''); }}
                        className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-[9.5px] font-bold uppercase cursor-pointer transition-all flex items-center gap-1">
                        <Coins className="w-3 h-3" /> Pay
                      </button>
                    )}
                    <button type="button" onClick={() => setShowRecurringPDF('guarantor_fee')}
                      className="px-3 py-1.5 border border-purple-200 bg-white hover:bg-purple-50 text-purple-700 rounded-xl text-[9.5px] font-bold uppercase cursor-pointer transition-all flex items-center gap-1">
                      <FileText className="w-3 h-3" /> PDF
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {previewImage && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[60] flex items-center justify-center p-6" onClick={() => setPreviewImage(null)}>
          <div className="relative max-w-2xl max-h-[85vh]">
            <img src={previewImage} alt="evidence preview" className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl border-4 border-white" />
            <a href={previewImage} download={`evidence_${Date.now()}.jpg`} onClick={e => e.stopPropagation()} className="absolute bottom-3 right-3 px-3 py-1.5 bg-white/90 hover:bg-white text-slate-800 text-[10px] font-bold uppercase rounded-lg shadow-md cursor-pointer">Download</a>
            <button onClick={() => setPreviewImage(null)} className="absolute -top-3 -right-3 bg-white rounded-full p-1.5 shadow-md cursor-pointer">
              <X className="w-4 h-4 text-slate-700" />
            </button>
          </div>
        </div>
      )}

      {/* Main Amortization Table */}
      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-widest mb-3 font-mono text-left">III. Installments Amortization Matrix:</span>
      <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white soft-card-shadow mb-6">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
              <th className="py-3.5 px-4 text-center">Month</th>
              <th className="py-3.5 px-3">Due Date</th>
              <th className="py-3.5 px-4 text-right">Installment</th>
              <th className="py-3.5 px-4 text-right text-rose-600">Late Fine</th>
              <th className="py-3.5 px-4 text-right">Total Due</th>
              <th className="py-3.5 px-4 text-right text-teal-850">Paid Amount</th>
              <th className="py-3.5 px-4 text-right font-sans">Remaining</th>
              <th className="py-3.5 px-5 text-center">Controls</th>
            </tr>
          </thead>
          <tbody className="text-[11px] font-mono leading-relaxed divide-y divide-slate-150 text-slate-705 bg-white">
            {evaluatedSchedule.map((inst) => {
              const isPaid = inst.status === 'Paid';
              const isOverdue = inst.status === 'Overdue';
              const totalDue = inst.amount + inst.lateFeeCharged;
              const paidAmount = inst.paidAmount || 0;
              const remainingDue = Math.max(0, totalDue - paidAmount);
              let statusText = 'Unpaid';
              let badgeColor = 'bg-slate-55/70 text-slate-500 border-slate-200';
              if (isPaid) { statusText = 'Cleared'; badgeColor = 'bg-teal-50 text-teal-600 border-teal-100'; }
              else if (paidAmount > 0) { statusText = 'Partial'; badgeColor = 'bg-amber-50 text-amber-600 border-amber-100 animate-pulse'; }
              else if (isOverdue) { statusText = 'Overdue'; badgeColor = 'bg-rose-50 text-rose-600 border-rose-100'; }

              return (
                <tr key={inst.monthNumber} className={`transition-colors ${isPaid ? 'bg-slate-50/20' : 'hover:bg-slate-50/10'}`}>
                  <td className={`py-3 px-4 text-center font-bold font-sans border-r border-slate-100/60 ${inst.monthNumber === 0 ? 'text-indigo-600 bg-indigo-50/20' : 'text-slate-400'}`}>
                    {inst.monthNumber === 0 ? 'Downpayment' : `#${inst.monthNumber}`}
                  </td>
                  <td className="py-3 px-3 text-slate-500 font-sans">{inst.dueDate}</td>
                  <td className="py-3 px-4 text-right text-slate-500 font-medium font-mono">{formatRM(inst.amount)}</td>
                  <td className="py-3 px-4 text-right text-rose-600 font-bold font-mono">{inst.lateFeeCharged > 0 ? `+${formatRM(inst.lateFeeCharged)}` : 'RM 0.00'}</td>
                  <td className="py-3 px-4 text-right text-slate-800 font-bold font-mono">{formatRM(totalDue)}</td>
                  <td className="py-3 px-4 text-right text-teal-700 font-semibold font-mono">{formatRM(paidAmount)}</td>
                  <td className="py-3 px-4 text-right text-slate-900 font-bold border-r border-slate-100/60 font-mono">{formatRM(remainingDue)}</td>
                  <td className="py-3 px-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <span className={`text-[8px] px-2 py-0.5 rounded font-black border uppercase tracking-widest ${badgeColor}`}>{statusText}</span>
                      <button
                        onClick={() => canModifyPayments && handleOpenPaymentModal(inst.monthNumber)}
                        disabled={!canModifyPayments}
                        className={`py-1.5 px-3 border border-slate-200 bg-white hover:bg-slate-50 text-slate-805 rounded-xl text-[9.5px] font-bold uppercase tracking-wider transition-all ${canModifyPayments ? 'cursor-pointer soft-button-shadow hover:-translate-y-0.5' : 'opacity-40 cursor-not-allowed'}`}
                      >
                        {isPaid ? 'Edit' : 'Deposit'}
                      </button>
                      {paidAmount > 0 && (
                        <button onClick={() => setReceiptMonth(inst.monthNumber)}
                          className="py-1.5 px-2.5 border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-[9.5px] font-bold uppercase tracking-wider transition-all cursor-pointer soft-button-shadow hover:-translate-y-0.5 flex items-center gap-1">
                          <FileText className="w-3 h-3" /><span>Receipt</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Info box */}
      <div className="p-4 border-2 border-slate-900 rounded-2xl flex items-start gap-3 bg-[#E1EEFF]/40 text-left">
        <Receipt className="w-5 h-5 text-gray-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed text-xs">
          <p className="font-extrabold text-slate-900 uppercase tracking-widest text-[10px]">Administrative Ledger Terms:</p>
          <p className="mt-1 text-slate-650 font-medium">Administrators can record variable partial payments. Each logged payment instantly updates the outstanding balance, with late conditions re-evaluated against the system clock.</p>
        </div>
      </div>

      {/* ===== MODALS ===== */}

      {/* Receipt PDFs */}
      {receiptMonth !== null && (() => {
        const inst = evaluatedSchedule.find(i => i.monthNumber === receiptMonth);
        if (!inst) return null;
        return (
          <ReceiptPDF customer={customer} plan={plan} installment={inst}
            headerCompanyName={headerCompanyName} headerCompanyPhone={headerCompanyPhone}
            logoUrl={logoUrl} onClose={() => setReceiptMonth(null)} />
        );
      })()}

      {extraFeeReceiptId && (() => {
        const fee = (plan.extraFees || []).find(f => f.id === extraFeeReceiptId);
        if (!fee) return null;
        return (
          <ExtraFeeReceiptPDF customer={customer} plan={plan} fee={fee}
            headerCompanyName={headerCompanyName} headerCompanyPhone={headerCompanyPhone}
            logoUrl={logoUrl} onClose={() => setExtraFeeReceiptId(null)} />
        );
      })()}

      {showRecurringPDF && (
        <RecurringFeePDF
          customer={customer} plan={plan}
          feeType={showRecurringPDF}
          monthsElapsed={monthsElapsed}
          totalAccrued={showRecurringPDF === 'service_fee' ? msfAccrued : sgfAccrued}
          totalPaid={showRecurringPDF === 'service_fee' ? msfPaid : sgfPaid}
          headerCompanyName={headerCompanyName} headerCompanyPhone={headerCompanyPhone}
          logoUrl={logoUrl} onClose={() => setShowRecurringPDF(null)} />
      )}

      {showEarlyTermPDF && plan.earlyTermination && (
        <EarlyTerminationPDF customer={customer} plan={plan} termination={plan.earlyTermination}
          headerCompanyName={headerCompanyName} headerCompanyPhone={headerCompanyPhone}
          logoUrl={logoUrl} onClose={() => setShowEarlyTermPDF(false)} />
      )}

      {/* MODAL: PAYMENT DEPOSIT */}
      {activePaymentModalMonth !== null && (
        <div className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 w-full max-w-md text-left animate-fade-in relative z-50 soft-card-shadow">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4 mb-5">
              <h3 className="font-semibold text-slate-850 tracking-tight font-sans text-sm flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-emerald-500" />
                Log Installment Payment #{activePaymentModalMonth}
              </h3>
              <button onClick={() => setActivePaymentModalMonth(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-full hover:bg-slate-50 transition-all"><X className="w-5 h-5" /></button>
            </div>
            {(() => {
              const instr = evaluatedSchedule.find(i => i.monthNumber === activePaymentModalMonth);
              if (!instr) return null;
              const totalAmount = instr.amount + instr.lateFeeCharged;
              return (
                <div className="space-y-4 font-sans text-xs">
                  <div className="grid grid-cols-2 gap-4 p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
                    <div>
                      <span className="text-[9px] text-gray-400 block font-medium uppercase tracking-wider">Base Installment:</span>
                      <span className="font-mono font-semibold text-slate-800">{formatRM(instr.amount)}</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-gray-400 block font-medium uppercase tracking-wider">Late Fine accrued:</span>
                      <span className="font-mono font-semibold text-rose-600">+{formatRM(instr.lateFeeCharged)}</span>
                    </div>
                    <div className="col-span-2 border-t border-slate-100 pt-2 flex justify-between">
                      <span className="text-[9px] text-slate-500 font-medium uppercase tracking-wider">Total Monthly Bill:</span>
                      <span className="font-mono font-semibold text-slate-900">{formatRM(totalAmount)}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block font-medium uppercase tracking-wider mb-1">Previously Repaid:</span>
                    <span className="font-mono text-sm font-semibold text-teal-800">{formatRM(instr.paidAmount || 0)}</span>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">New Total Paid Amount (累计已还款数额):</label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-2.5 font-mono text-slate-400 font-semibold text-xs">RM</span>
                      <input type="number" step="0.01" value={depositAmountInput} onChange={e => setDepositAmountInput(e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-slate-400 bg-slate-50/50 focus:bg-white transition-all text-slate-800" />
                    </div>
                    <p className="text-[9px] text-slate-400 mt-1.5 uppercase font-light">Set cumulative repayment. ≥ {formatRM(totalAmount)} marks it cleared.</p>
                  </div>
                  {errorText && <div className="p-3 bg-rose-50 border border-rose-150 text-rose-800 rounded-xl font-medium flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" /><span>{errorText}</span></div>}
                  <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                    <button type="button" onClick={() => setActivePaymentModalMonth(null)} className="px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-xl cursor-pointer transition-all">Cancel</button>
                    <button type="button" onClick={handleSavePayment} className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-xl text-xs transition-all shadow-sm hover:-translate-y-0.5 cursor-pointer">Commit Payment</button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* MODAL: ADD EXTRA FEE */}
      {showExtraFeeModal && (
        <div className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200/80 rounded-3xl p-7 w-full max-w-md soft-card-shadow text-left animate-fade-in relative z-50 font-sans">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3.5 mb-4">
              <h3 className="font-semibold text-slate-850 tracking-tight text-sm flex items-center gap-1.5 font-sans"><Ticket className="w-4 h-4 text-amber-500" />Add Extra Surcharge / 加收费用</h3>
              <button onClick={() => setShowExtraFeeModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-full hover:bg-slate-50 transition-all"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4 font-sans text-xs">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1.5">Fee Charge Amount (加收费用金额):</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 font-mono text-slate-400 font-semibold text-xs">RM</span>
                  <input type="number" step="0.01" placeholder="e.g. 150.00" value={extraFeeAmount} onChange={e => setExtraFeeAmount(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 text-xs font-mono border border-slate-205 rounded-xl focus:outline-none focus:border-slate-400 bg-slate-50/50 focus:bg-white transition-all text-slate-805 font-semibold" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1.5">Reason for Surcharge (加收费用原因):</label>
                <input type="text" placeholder="e.g. Legal notification fee" value={extraFeeReason} onChange={e => setExtraFeeReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-sans border border-slate-205 rounded-xl focus:outline-none focus:border-slate-400 bg-slate-50/50 focus:bg-white transition-all text-slate-805 font-medium" />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1.5">Evidence / Receipt Images (证据/收据照片，最多5张):</label>
                <input ref={evidenceFileInputRef} type="file" accept="image/*" multiple onChange={handleEvidenceFileChange} className="hidden" id="evidence-file-input" />
                <button type="button" onClick={() => evidenceFileInputRef.current?.click()} disabled={extraFeeEvidenceImages.length >= 5}
                  className={`w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 text-xs font-medium text-slate-500 hover:border-amber-300 hover:text-amber-600 hover:bg-amber-50/40 transition-all cursor-pointer ${extraFeeEvidenceImages.length >= 5 ? 'opacity-50 cursor-not-allowed' : ''}`}>
                  <ImagePlus className="w-4 h-4" /><span>{extraFeeEvidenceImages.length >= 5 ? 'Max 5 reached' : 'Upload receipt / proof'}</span>
                </button>
                {extraFeeEvidenceImages.length > 0 && (
                  <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                    {extraFeeEvidenceImages.map((img, idx) => (
                      <div key={idx} className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-200 group shrink-0">
                        <img src={img} alt={`ev-${idx}`} className="w-full h-full object-cover" />
                        <button type="button" onClick={() => setExtraFeeEvidenceImages(prev => prev.filter((_, i) => i !== idx))} className="absolute top-0.5 right-0.5 bg-rose-500 hover:bg-rose-600 rounded-full p-0.5 cursor-pointer shadow-sm"><X className="w-2.5 h-2.5 text-white" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {errorText && <div className="p-3 bg-rose-50 border border-rose-150 text-rose-800 rounded-xl font-medium flex items-center gap-1.5 font-sans"><AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" /><span>{errorText}</span></div>}
              <div className="flex justify-end gap-2.5 pt-3.5 border-t border-slate-100 font-sans">
                <button type="button" onClick={() => setShowExtraFeeModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-700 rounded-xl cursor-pointer">Cancel</button>
                <button type="button" onClick={handleSaveExtraFee} className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-xs hover:-translate-y-0.5 transition-all shadow-sm cursor-pointer">Apply Surcharge</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EXTRA FEE PAYMENT */}
      {showExtraFeePayModal && (() => {
        const fee = (plan.extraFees || []).find(f => f.id === showExtraFeePayModal);
        if (!fee) return null;
        const feePaidSoFar = fee.paidAmount ?? (fee.paid ? fee.amount : 0);
        const feeRemaining = Math.max(0, fee.amount - feePaidSoFar);
        return (
          <div className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200/80 rounded-3xl p-6 w-full max-w-md text-left animate-fade-in relative z-50 soft-card-shadow font-sans">
              <div className="flex justify-between items-center border-b border-slate-100 pb-4 mb-5">
                <h3 className="font-semibold text-slate-850 tracking-tight text-sm flex items-center gap-1.5"><Ticket className="w-4 h-4 text-amber-500" />Pay Extra Fee</h3>
                <button onClick={() => { setShowExtraFeePayModal(null); setErrorText(''); }} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-full hover:bg-slate-50 transition-all"><X className="w-5 h-5" /></button>
              </div>
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                  <p className="font-bold text-amber-800">{fee.reason}</p>
                  <p className="text-amber-700 mt-1">Total: <strong>{formatRM(fee.amount)}</strong> | Paid: <strong>{formatRM(feePaidSoFar)}</strong> | Remaining: <strong>{formatRM(feeRemaining)}</strong></p>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1.5">Payment Amount (this transaction):</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 font-mono text-slate-400 font-semibold text-xs">RM</span>
                    <input type="number" step="0.01" value={extraFeePayAmount} onChange={e => setExtraFeePayAmount(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-slate-400 bg-slate-50/50 focus:bg-white transition-all text-slate-800" />
                  </div>
                </div>
                {errorText && <div className="p-3 bg-rose-50 border border-rose-150 text-rose-800 rounded-xl font-medium flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" /><span>{errorText}</span></div>}
                <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button type="button" onClick={() => { setShowExtraFeePayModal(null); setErrorText(''); }} className="px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-xl cursor-pointer transition-all">Cancel</button>
                  <button type="button" onClick={handleExtraFeePaySave} className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-xl text-xs transition-all shadow-sm hover:-translate-y-0.5 cursor-pointer">Commit Payment</button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: RECURRING FEE PAYMENT */}
      {showRecurringPayModal && (
        <div className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 w-full max-w-md text-left animate-fade-in relative z-50 soft-card-shadow font-sans">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4 mb-5">
              <h3 className="font-semibold text-slate-850 tracking-tight text-sm flex items-center gap-1.5">
                <RefreshCw className="w-4 h-4 text-blue-500" />
                {showRecurringPayModal === 'service_fee' ? 'Pay Monthly Service Fee' : 'Pay Guarantor Fee'}
              </h3>
              <button onClick={() => { setShowRecurringPayModal(null); setErrorText(''); }} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-full hover:bg-slate-50 transition-all"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className={`p-3 rounded-xl border ${showRecurringPayModal === 'service_fee' ? 'bg-blue-50 border-blue-200' : 'bg-purple-50 border-purple-200'}`}>
                {showRecurringPayModal === 'service_fee' ? (
                  <p className="text-blue-800">Accrued: <strong>{formatRM(msfAccrued)}</strong> | Paid: <strong>{formatRM(msfPaid)}</strong> | Outstanding: <strong>{formatRM(msfOutstanding)}</strong></p>
                ) : (
                  <p className="text-purple-800">Accrued: <strong>{formatRM(sgfAccrued)}</strong> | Paid: <strong>{formatRM(sgfPaid)}</strong> | Outstanding: <strong>{formatRM(sgfOutstanding)}</strong></p>
                )}
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1.5">Payment Amount (additional):</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 font-mono text-slate-400 font-semibold text-xs">RM</span>
                  <input type="number" step="0.01" value={recurringPayAmount} onChange={e => setRecurringPayAmount(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-slate-400 bg-slate-50/50 focus:bg-white transition-all text-slate-800" />
                </div>
              </div>
              {errorText && <div className="p-3 bg-rose-50 border border-rose-150 text-rose-800 rounded-xl font-medium flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" /><span>{errorText}</span></div>}
              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => { setShowRecurringPayModal(null); setErrorText(''); }} className="px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-xl cursor-pointer transition-all">Cancel</button>
                <button type="button" onClick={handleSaveRecurringPay} className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-xl text-xs transition-all shadow-sm hover:-translate-y-0.5 cursor-pointer">Commit Payment</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EARLY TERMINATION CONFIRM */}
      {showEarlyTermModal && earlyTermData && (
        <div className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 w-full max-w-lg text-left animate-fade-in relative z-50 soft-card-shadow font-sans">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4 mb-5">
              <h3 className="font-semibold text-rose-800 tracking-tight text-sm flex items-center gap-1.5"><Scissors className="w-4 h-4 text-rose-500" />Early Termination Settlement (提前结束协议)</h3>
              <button onClick={() => setShowEarlyTermModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-full hover:bg-slate-50 transition-all"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3 text-xs font-sans">
              <div className="p-4 bg-rose-50/80 border border-rose-200 rounded-2xl">
                <p className="text-[10px] font-extrabold text-rose-700 uppercase tracking-wider mb-2">Settlement Calculation</p>
                <div className="space-y-1.5 font-mono">
                  <div className="flex justify-between"><span className="text-rose-600">① Overdue Fee (逾期费用)</span><span className="font-bold text-rose-700">+{formatRM(earlyTermData.overdueCharge)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-600">② Remaining Principal (剩余本金)</span><span className="font-semibold">+{formatRM(earlyTermData.remainingPrincipal)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-600">③ Accrued Interest (已产生利息)</span><span className="font-semibold">+{formatRM(earlyTermData.accruedInterest)}</span></div>
                  <div className="flex justify-between border-t border-rose-200 pt-1.5"><span className="text-blue-600">④ Less Unexpired Interest (未到期利息)</span><span className="text-blue-600 font-semibold">-{formatRM(earlyTermData.unexpiredInterest)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400 italic">⑤ Penalty Fee (违约金)</span><span className="text-slate-400">RM 0.00 (Waived)</span></div>
                  <div className="flex justify-between border-t-2 border-rose-300 pt-2 mt-1">
                    <span className="font-extrabold text-rose-900 uppercase">TOTAL SETTLEMENT</span>
                    <span className="font-extrabold text-rose-700 text-[13px]">{formatRM(earlyTermData.totalSettlement)}</span>
                  </div>
                </div>
              </div>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-amber-800">Borrower must pay <strong>{formatRM(earlyTermData.totalSettlement)}</strong> within <strong>2 days</strong> (deadline: <strong>{earlyTermData.paymentDeadline}</strong>). No penalty fee is charged.</p>
              </div>
              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowEarlyTermModal(false)} className="px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-xl cursor-pointer transition-all">Cancel</button>
                <button type="button"
                  onClick={() => {
                    onTriggerEarlyTermination && onTriggerEarlyTermination(earlyTermData);
                    setShowEarlyTermModal(false);
                  }}
                  className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-medium rounded-xl text-xs transition-all shadow-sm hover:-translate-y-0.5 cursor-pointer">
                  Confirm Early Termination
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
