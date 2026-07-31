import React, { useEffect } from 'react';
import { Customer, InstallmentPlan, CustomerDeposit } from '../types';
import { formatRM } from '../utils/calc';
import { X, Printer, ArrowDownLeft, PiggyBank } from 'lucide-react';

interface TransactionHistoryPDFProps {
  customer: Customer;
  plan: InstallmentPlan;
  sessionDate: string;
  headerCompanyName?: string;
  headerCompanyPhone?: string;
  logoUrl?: string;
  onClose: () => void;
}

type TxRow = {
  date: string;
  type: string;
  description: string;
  amount: number;
  category: 'payment' | 'deposit' | 'fee';
};

function buildRows(plan: InstallmentPlan, sessionDate: string): TxRow[] {
  const rows: TxRow[] = [];

  // Installment payments
  plan.schedule.forEach(inst => {
    if (inst.paidAmount && inst.paidAmount > 0) {
      rows.push({
        date: inst.paidDate || inst.dueDate,
        type: inst.monthNumber === 0 ? 'Downpayment' : `Installment #${inst.monthNumber}`,
        description: inst.monthNumber === 0
          ? `头期款 — Due: ${inst.dueDate}`
          : `期款 ${inst.monthNumber}/${plan.schedule.filter(s => s.monthNumber > 0).length} — Due: ${inst.dueDate}${inst.lateFeeCharged > 0 ? ` (+${formatRM(inst.lateFeeCharged)} late fee)` : ''}`,
        amount: inst.paidAmount,
        category: 'payment',
      });
    }
  });

  // Extra fees paid
  (plan.extraFees || []).forEach(fee => {
    if (fee.paidAmount && fee.paidAmount > 0) {
      rows.push({
        date: fee.paidDate || fee.date,
        type: 'Extra Fee',
        description: `额外费用 — ${fee.reason}`,
        amount: fee.paidAmount,
        category: 'fee',
      });
    }
  });

  // Monthly service fee
  if (plan.input.monthlyServiceFeeEnabled && (plan.monthlyServiceFeePaidTotal ?? 0) > 0) {
    rows.push({
      date: sessionDate,
      type: 'Service Fee',
      description: `月度服务费 @ ${formatRM(plan.input.monthlyServiceFeeAmount ?? 0)}/mo`,
      amount: plan.monthlyServiceFeePaidTotal ?? 0,
      category: 'fee',
    });
  }

  // Guarantor fee
  if (plan.input.subsidiaryGuarantorEnabled && (plan.subsidiaryGuarantorPaidTotal ?? 0) > 0) {
    rows.push({
      date: sessionDate,
      type: 'Guarantor Fee',
      description: `担保费 — ${plan.input.subsidiaryGuarantorName || 'Subsidiary Co.'}`,
      amount: plan.subsidiaryGuarantorPaidTotal ?? 0,
      category: 'fee',
    });
  }

  // Early termination
  if (plan.earlyTermination?.paid) {
    rows.push({
      date: plan.earlyTermination.paidDate || plan.earlyTermination.triggeredDate,
      type: 'Early Settlement',
      description: `提前结清 — Notice: ${plan.earlyTermination.triggeredDate}`,
      amount: plan.earlyTermination.totalSettlement,
      category: 'payment',
    });
  }

  // Deposits (customer savings)
  (plan.deposits || []).forEach(dep => {
    rows.push({
      date: dep.date,
      type: 'Deposit',
      description: `客户存款${dep.notes ? ` — ${dep.notes}` : ''}`,
      amount: dep.amount,
      category: 'deposit',
    });
  });

  // Sort by date ascending (oldest first, like a real bank statement)
  rows.sort((a, b) => (a.date < b.date ? -1 : 1));
  return rows;
}

export const TransactionHistoryPDF: React.FC<TransactionHistoryPDFProps> = ({
  customer,
  plan,
  sessionDate,
  headerCompanyName,
  headerCompanyPhone,
  logoUrl,
  onClose,
}) => {
  const companyName = headerCompanyName || 'CRE CREDIT & LEASING';
  const companyPhone = headerCompanyPhone || '';
  const rows = buildRows(plan, sessionDate);
  const totalPayments = rows.filter(r => r.category !== 'deposit').reduce((s, r) => s + r.amount, 0);
  const totalDeposits = rows.filter(r => r.category === 'deposit').reduce((s, r) => s + r.amount, 0);
  const depositBalance = totalDeposits - (plan.depositUsedTotal ?? 0);

  // Running balance column (cumulative payments collected — excluding deposits)
  let running = 0;

  useEffect(() => {
    document.body.classList.add('cre-print-mode');
    return () => document.body.classList.remove('cre-print-mode');
  }, []);

  useEffect(() => {
    const element = document.getElementById('tx-history-pdf-a4');
    if (!element) return;
    const originalParent = element.parentElement!;
    const originalNextSibling = element.nextSibling;
    document.body.appendChild(element);
    return () => {
      if (originalNextSibling) {
        originalParent.insertBefore(element, originalNextSibling);
      } else {
        originalParent.appendChild(element);
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-[75] flex items-center justify-center p-4 print:hidden">
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden soft-card-shadow">
        {/* Modal toolbar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ArrowDownLeft className="w-4 h-4 text-teal-500" />
            Transaction Statement / 交易账单
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Download / Print</span>
            </button>
            <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-full hover:bg-slate-100 transition-all">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#F0F4F8] p-4">
          <div
            id="tx-history-pdf-a4"
            className="print-page mx-auto w-full max-w-[210mm] bg-white shadow-xl font-sans text-left rounded-[24px] overflow-hidden"
          >
            {/* TNG-style teal gradient header */}
            <div className="bg-gradient-to-r from-teal-700 via-teal-600 to-cyan-600 px-8 py-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  {logoUrl ? (
                    <img src={logoUrl} alt="Logo" className="w-14 h-14 object-contain rounded-2xl bg-white/20 p-1.5 border border-white/30" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center font-extrabold text-sm text-white">CRE</div>
                  )}
                  <div>
                    <h1 className="text-lg font-extrabold tracking-tight uppercase">{companyName}</h1>
                    {companyPhone && <p className="text-[10px] text-teal-100 font-mono uppercase tracking-wider">{companyPhone}</p>}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-teal-100 uppercase font-bold tracking-widest">Account Statement</p>
                  <p className="text-[9px] text-teal-200 font-mono mt-0.5">交易记录账单</p>
                  <p className="text-[9px] text-teal-200 font-mono mt-1">Generated: {new Date().toISOString().split('T')[0]}</p>
                </div>
              </div>

              {/* Customer info band */}
              <div className="mt-5 bg-white/15 rounded-2xl px-5 py-3.5 flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <p className="text-[9px] text-teal-100 uppercase font-bold tracking-wider">Account Holder / 账户持有人</p>
                  <p className="text-base font-extrabold text-white mt-0.5">{customer.name}</p>
                  <p className="text-[10px] text-teal-100 font-mono">{customer.code} · IC: {customer.icNumber}</p>
                </div>
                <div className="text-right">
                  <p className="text-[9px] text-teal-100 uppercase font-bold tracking-wider">Financing Period</p>
                  <p className="text-[11px] text-white font-mono">{customer.startDate} → {customer.endDate}</p>
                  <p className="text-[9px] text-teal-100 font-mono mt-0.5">Plan: {plan.input.months} months</p>
                </div>
              </div>
            </div>

            {/* Summary bar (TNG-style 3 cards) */}
            <div className="grid grid-cols-3 gap-0 border-b border-slate-100">
              <div className="p-4 border-r border-slate-100 text-center">
                <p className="text-[8px] text-slate-400 uppercase font-bold tracking-wider">Total Collected</p>
                <p className="text-[15px] font-extrabold font-mono text-teal-700 mt-0.5">{formatRM(totalPayments)}</p>
                <p className="text-[8px] text-slate-400 font-mono">已收款项</p>
              </div>
              <div className="p-4 border-r border-slate-100 text-center">
                <p className="text-[8px] text-slate-400 uppercase font-bold tracking-wider">Deposit In</p>
                <p className="text-[15px] font-extrabold font-mono text-blue-700 mt-0.5">{formatRM(totalDeposits)}</p>
                <p className="text-[8px] text-slate-400 font-mono">客户存款</p>
              </div>
              <div className="p-4 text-center">
                <p className="text-[8px] text-slate-400 uppercase font-bold tracking-wider">Deposit Balance</p>
                <p className={`text-[15px] font-extrabold font-mono mt-0.5 ${depositBalance > 0 ? 'text-emerald-700' : 'text-slate-500'}`}>{formatRM(depositBalance)}</p>
                <p className="text-[8px] text-slate-400 font-mono">存款余额</p>
              </div>
            </div>

            {/* Transaction list */}
            <div className="px-6 py-4">
              <p className="text-[8px] text-slate-400 uppercase font-bold tracking-widest mb-3">All Transactions / 所有交易记录</p>

              {rows.length === 0 ? (
                <div className="py-10 text-center text-slate-400 text-[11px]">No transactions recorded yet.</div>
              ) : (
                <table className="w-full border-collapse text-[9.5px]">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-100">
                      <th className="py-2.5 px-3 text-left text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">Date / 日期</th>
                      <th className="py-2.5 px-3 text-left text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">Type / 类型</th>
                      <th className="py-2.5 px-3 text-left text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">Description / 说明</th>
                      <th className="py-2.5 px-3 text-right text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">Amount / 金额</th>
                      <th className="py-2.5 px-3 text-right text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">Running Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, idx) => {
                      if (row.category !== 'deposit') running += row.amount;
                      const isDeposit = row.category === 'deposit';
                      return (
                        <tr key={idx} className={`border-b border-slate-50 ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'}`}>
                          <td className="py-2.5 px-3 font-mono text-slate-600 font-semibold whitespace-nowrap">{row.date}</td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2 py-0.5 rounded text-[7.5px] font-bold uppercase tracking-wider ${
                              isDeposit
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : row.category === 'fee'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-teal-50 text-teal-700 border border-teal-200'
                            }`}>
                              {row.type}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 max-w-[180px]">{row.description}</td>
                          <td className={`py-2.5 px-3 text-right font-mono font-bold ${isDeposit ? 'text-blue-700' : 'text-teal-700'}`}>
                            {isDeposit ? '' : ''}{formatRM(row.amount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700 font-semibold">
                            {isDeposit ? '—' : formatRM(running)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-teal-50 border-t-2 border-teal-200">
                      <td colSpan={3} className="py-3 px-3 text-[8.5px] font-extrabold text-teal-800 uppercase tracking-wider">Total Payments Collected / 总收款</td>
                      <td className="py-3 px-3 text-right font-mono font-extrabold text-teal-900 text-[12px]">{formatRM(totalPayments)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div>
                <p className="text-[8px] text-slate-400 font-mono uppercase font-bold">Statement ID</p>
                <p className="text-[8px] text-slate-500 font-mono">{`STMT-${customer.code}-${plan.id.slice(-6).toUpperCase()}`}</p>
              </div>
              <p className="text-[7.5px] text-slate-350 font-mono max-w-[260px] text-right leading-snug text-slate-400">
                System-generated statement. All figures are accurate as of the reference date. Retain for your records.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
