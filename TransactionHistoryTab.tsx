import React, { useState } from 'react';
import { Customer, InstallmentPlan } from '../types';
import { formatRM, calcRecurringFeeMonthsElapsed } from '../utils/calc';
import { History, CheckCircle2, Clock, Receipt, Coins, Ticket, TrendingDown, FileText, X } from 'lucide-react';

interface TransactionHistoryTabProps {
  customer: Customer;
  plan: InstallmentPlan;
  sessionDate: string;
  headerCompanyName?: string;
  headerCompanyPhone?: string;
  logoUrl?: string;
}

type TxType = 'installment' | 'extra_fee' | 'service_fee' | 'guarantor_fee' | 'early_termination' | 'downpayment';

interface TxRow {
  id: string;
  date: string;
  type: TxType;
  description: string;
  amount: number;
  status: 'paid' | 'pending' | 'partial';
}

export const TransactionHistoryTab: React.FC<TransactionHistoryTabProps> = ({
  customer,
  plan,
  sessionDate,
  headerCompanyName,
  headerCompanyPhone,
  logoUrl,
}) => {
  const [filterType, setFilterType] = useState<TxType | 'all'>('all');

  // Build transaction list from all plan data
  const rows: TxRow[] = [];

  // 1. Installment payments (months 0+)
  plan.schedule.forEach(inst => {
    if (inst.paidAmount && inst.paidAmount > 0) {
      rows.push({
        id: `inst-${inst.monthNumber}`,
        date: inst.paidDate || inst.dueDate,
        type: inst.monthNumber === 0 ? 'downpayment' : 'installment',
        description: inst.monthNumber === 0
          ? `Downpayment (头期) — Due: ${inst.dueDate}`
          : `Installment #${inst.monthNumber} — Due: ${inst.dueDate}${inst.lateFeeCharged > 0 ? ` (incl. late fee +${formatRM(inst.lateFeeCharged)})` : ''}`,
        amount: inst.paidAmount,
        status: inst.status === 'Paid' ? 'paid' : 'partial',
      });
    }
  });

  // 2. Extra fee payments
  (plan.extraFees || []).forEach(fee => {
    if (fee.paidAmount && fee.paidAmount > 0) {
      rows.push({
        id: `ef-${fee.id}`,
        date: fee.paidDate || fee.date,
        type: 'extra_fee',
        description: `Extra Fee: ${fee.reason} — Charged: ${fee.date}`,
        amount: fee.paidAmount,
        status: fee.paid ? 'paid' : 'partial',
      });
    }
  });

  // 3. Monthly auto service fee (if enabled and has payments)
  if (plan.input.monthlyServiceFeeEnabled && (plan.monthlyServiceFeePaidTotal ?? 0) > 0) {
    rows.push({
      id: 'msf-total',
      date: sessionDate,
      type: 'service_fee',
      description: `Monthly Service Fee @ ${formatRM(plan.input.monthlyServiceFeeAmount ?? 0)}/mo — Total Paid`,
      amount: plan.monthlyServiceFeePaidTotal ?? 0,
      status: 'paid',
    });
  }

  // 4. Subsidiary guarantor fee (if enabled and has payments)
  if (plan.input.subsidiaryGuarantorEnabled && (plan.subsidiaryGuarantorPaidTotal ?? 0) > 0) {
    rows.push({
      id: 'sgf-total',
      date: sessionDate,
      type: 'guarantor_fee',
      description: `Guarantor Fee (${plan.input.subsidiaryGuarantorName || 'Subsidiary Co.'}) @ ${formatRM(plan.input.subsidiaryGuarantorFeeAmount ?? 0)}/mo — Total Paid`,
      amount: plan.subsidiaryGuarantorPaidTotal ?? 0,
      status: 'paid',
    });
  }

  // 5. Early termination (if settled)
  if (plan.earlyTermination?.paid) {
    rows.push({
      id: 'et-1',
      date: plan.earlyTermination.paidDate || plan.earlyTermination.triggeredDate,
      type: 'early_termination',
      description: `Early Termination Settlement — Notice: ${plan.earlyTermination.triggeredDate}`,
      amount: plan.earlyTermination.totalSettlement,
      status: 'paid',
    });
  }

  // Sort by date descending
  rows.sort((a, b) => (a.date > b.date ? -1 : 1));

  const filtered = filterType === 'all' ? rows : rows.filter(r => r.type === filterType);
  const totalPaid = rows.reduce((sum, r) => sum + r.amount, 0);

  const typeIcon = (type: TxType) => {
    switch (type) {
      case 'installment': return <Coins className="w-3.5 h-3.5 text-teal-500" />;
      case 'downpayment': return <TrendingDown className="w-3.5 h-3.5 text-indigo-500" />;
      case 'extra_fee': return <Ticket className="w-3.5 h-3.5 text-amber-500" />;
      case 'service_fee': return <Receipt className="w-3.5 h-3.5 text-blue-500" />;
      case 'guarantor_fee': return <FileText className="w-3.5 h-3.5 text-purple-500" />;
      case 'early_termination': return <X className="w-3.5 h-3.5 text-rose-500" />;
    }
  };

  const typeLabel = (type: TxType) => {
    switch (type) {
      case 'installment': return 'Installment';
      case 'downpayment': return 'Downpayment';
      case 'extra_fee': return 'Extra Fee';
      case 'service_fee': return 'Service Fee';
      case 'guarantor_fee': return 'Guarantor Fee';
      case 'early_termination': return 'Early Settlement';
    }
  };

  const typeBadge = (type: TxType) => {
    switch (type) {
      case 'installment': return 'bg-teal-50 text-teal-700 border-teal-200';
      case 'downpayment': return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'extra_fee': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'service_fee': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'guarantor_fee': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'early_termination': return 'bg-rose-50 text-rose-700 border-rose-200';
    }
  };

  return (
    <div className="bg-white/80 backdrop-blur-md rounded-3xl border border-slate-200/50 p-6 soft-card-shadow">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-100 pb-5 mb-6 gap-3">
        <div className="text-left">
          <h3 className="text-sm font-semibold text-slate-800 tracking-tight flex items-center gap-2">
            <History className="w-4 h-4 text-slate-400" />
            <span>Payment Transaction History (交易记录)</span>
          </h3>
          <p className="text-[11.5px] text-slate-500 mt-1 font-sans font-light">
            All payment events for {customer.name} ({customer.code})
          </p>
        </div>

        {/* Summary card */}
        <div className="bg-teal-50 border border-teal-200 rounded-2xl px-5 py-3 text-left">
          <span className="text-[9px] text-teal-700 block uppercase font-bold tracking-wider">Total Collected</span>
          <span className="text-xl font-bold font-mono text-teal-900">{formatRM(totalPaid)}</span>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-1.5 mb-5">
        {(['all', 'installment', 'downpayment', 'extra_fee', 'service_fee', 'guarantor_fee', 'early_termination'] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`px-3 py-1 rounded-lg text-[9.5px] font-bold uppercase tracking-wider transition-all cursor-pointer border ${
              filterType === t
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t === 'all' ? `All (${rows.length})` : typeLabel(t as TxType)}
          </button>
        ))}
      </div>

      {/* Transaction table */}
      {filtered.length === 0 ? (
        <div className="py-12 text-center border border-slate-150 rounded-2xl bg-slate-50/50">
          <History className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-xs text-slate-400 font-sans">No transactions recorded yet.</p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white soft-card-shadow">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                <th className="py-3 px-4">Date / 日期</th>
                <th className="py-3 px-4">Type / 类型</th>
                <th className="py-3 px-4">Description / 说明</th>
                <th className="py-3 px-4 text-right">Amount / 金额</th>
                <th className="py-3 px-4 text-center">Status / 状态</th>
              </tr>
            </thead>
            <tbody className="text-[11px] font-mono leading-relaxed divide-y divide-slate-100">
              {filtered.map(row => (
                <tr key={row.id} className="hover:bg-slate-50/40 transition-colors">
                  <td className="py-3 px-4 font-mono text-slate-600 font-semibold">{row.date}</td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${typeBadge(row.type)}`}>
                      {typeIcon(row.type)}
                      {typeLabel(row.type)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 font-sans font-normal max-w-xs">{row.description}</td>
                  <td className="py-3 px-4 text-right font-bold text-teal-700 text-[12px]">{formatRM(row.amount)}</td>
                  <td className="py-3 px-4 text-center">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                      row.status === 'paid'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}>
                      {row.status === 'paid' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {row.status === 'paid' ? 'Paid' : 'Partial'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-200">
                <td colSpan={3} className="py-3 px-4 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                  Total Payments Collected
                </td>
                <td className="py-3 px-4 text-right font-extrabold text-teal-800 text-[13px] font-mono">
                  {formatRM(filtered.reduce((s, r) => s + r.amount, 0))}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Early termination pending notice */}
      {plan.earlyTermination && !plan.earlyTermination.paid && (
        <div className="mt-5 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3">
          <X className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-rose-800 uppercase tracking-wider">Early Termination Pending</p>
            <p className="text-[11px] text-rose-700 mt-0.5">
              Settlement amount of <strong>{formatRM(plan.earlyTermination.totalSettlement)}</strong> due by{' '}
              <strong>{plan.earlyTermination.paymentDeadline}</strong>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
