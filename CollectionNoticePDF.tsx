import React, { useEffect } from 'react';
import { Customer, InstallmentPlan, RepaymentInstallment } from '../types';
import { formatRM } from '../utils/calc';
import { X, Printer, AlertTriangle } from 'lucide-react';

interface CollectionNoticePDFProps {
  customer: Customer;
  plan: InstallmentPlan;
  overdueInstallments: RepaymentInstallment[];
  totalLateFees: number;
  sessionDate: string;
  headerCompanyName?: string;
  headerCompanyPhone?: string;
  logoUrl?: string;
  onClose: () => void;
}

const daysBetween = (from: string, to: string) => {
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  return Math.max(0, Math.round((b - a) / (1000 * 60 * 60 * 24)));
};

export const CollectionNoticePDF: React.FC<CollectionNoticePDFProps> = ({
  customer,
  plan,
  overdueInstallments,
  totalLateFees,
  sessionDate,
  headerCompanyName,
  headerCompanyPhone,
  logoUrl,
  onClose,
}) => {
  const companyName = headerCompanyName || 'CRE CREDIT & LEASING';
  const companyPhone = headerCompanyPhone || '+6012-345 6789';

  const overdueOutstanding = overdueInstallments.reduce(
    (sum, inst) => sum + Math.max(0, inst.amount + inst.lateFeeCharged - (inst.paidAmount || 0)),
    0
  );
  const noticeNo = `NOTICE-${customer.code}-${plan.id.slice(-4).toUpperCase()}`;

  useEffect(() => {
    document.body.classList.add('cre-print-mode');
    return () => document.body.classList.remove('cre-print-mode');
  }, []);

  useEffect(() => {
    const element = document.getElementById('collection-notice-a4');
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

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-[60] flex items-center justify-center p-4 print:hidden">
      <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden soft-card-shadow">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            Collection Notice / 催收通知书
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Download / Print PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-full hover:bg-slate-50 transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#FAF9F5]/40 p-4">
          <div
            id="collection-notice-a4"
            className="print-page mx-auto w-full max-w-[210mm] min-h-[148mm] bg-white text-slate-900 p-8 md:p-10 shadow-xl border border-slate-200 rounded-[24px] font-sans text-left leading-relaxed text-sm relative"
          >
            {/* Header */}
            <div className="border-b-2 border-slate-900 pb-4 mb-5 flex justify-between items-center">
              <div className="flex items-center gap-3">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Company Logo"
                    className="w-12 h-12 object-contain rounded-xl border border-pink-200 bg-white p-1 shadow-xs"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#D0FAFB] via-[#FFF0F7] to-[#E1EEFF] flex items-center justify-center font-extrabold text-xs text-slate-900 border border-pink-200">
                    CRE
                  </div>
                )}
                <div>
                  <h1 className="text-base font-extrabold tracking-tight text-slate-900 uppercase">{companyName}</h1>
                  {companyPhone && (
                    <p className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold">
                      Contact: {companyPhone}
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <span className="text-[8px] font-extrabold text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-1 uppercase tracking-widest rounded-md">
                  Overdue Collection Notice
                </span>
                <p className="text-[8px] text-slate-400 font-mono font-bold mt-1.5">
                  Issued: {sessionDate}
                </p>
              </div>
            </div>

            {/* Notice meta */}
            <div className="grid grid-cols-2 gap-4 mb-5">
              <div className="bg-slate-50/60 border border-slate-150 rounded-xl p-3">
                <span className="text-[7.5px] text-slate-400 font-bold block uppercase tracking-wider mb-1">Notice No / 通知编号</span>
                <p className="text-[11px] font-black text-slate-900 font-mono">{noticeNo}</p>
              </div>
              <div className="bg-slate-50/60 border border-slate-150 rounded-xl p-3">
                <span className="text-[7.5px] text-slate-400 font-bold block uppercase tracking-wider mb-1">Overdue Installments / 逾期期数</span>
                <p className="text-[11px] font-black text-rose-700 font-mono">{overdueInstallments.length} installment(s)</p>
              </div>
            </div>

            {/* Customer info */}
            <div className="mb-5">
              <span className="text-[7.5px] text-slate-400 font-extrabold block uppercase tracking-wider mb-1.5 border-b border-slate-150 pb-1">
                Customer Information / 客户资料
              </span>
              <div className="grid grid-cols-2 gap-2 mt-2 text-[10px]">
                <p><span className="text-slate-400 font-bold uppercase">Name:</span> <span className="font-bold text-slate-900">{customer.name}</span></p>
                <p><span className="text-slate-400 font-bold uppercase">Customer Code:</span> <span className="font-bold text-slate-900 font-mono">{customer.code}</span></p>
                <p><span className="text-slate-400 font-bold uppercase">IC Number:</span> <span className="font-bold text-slate-900 font-mono">{customer.icNumber}</span></p>
                <p><span className="text-slate-400 font-bold uppercase">Phone:</span> <span className="font-bold text-slate-900 font-mono">{customer.phoneNumber}</span></p>
              </div>
            </div>

            {/* Notice body */}
            <div className="mb-5 bg-rose-50/50 border border-rose-200 rounded-xl p-3.5">
              <p className="text-[10px] text-rose-800 leading-relaxed">
                Dear {customer.name}, our records show that the installment(s) listed below under contract reference
                <span className="font-mono font-bold"> {plan.id.slice(-6).toUpperCase()}</span> remain unpaid past their due date.
                Please settle the outstanding amount as soon as possible to avoid further late charges or contract action.
                <br />
                尊敬的 {customer.name}，您名下合约的以下分期款项已逾期未付，请尽快安排还款，以免产生更多逾期费用或影响合约状态。
              </p>
            </div>

            {/* Overdue breakdown */}
            <div className="mb-5">
              <span className="text-[7.5px] text-slate-400 font-extrabold block uppercase tracking-wider mb-1.5 border-b border-slate-150 pb-1">
                Overdue Installment Breakdown / 逾期明细
              </span>
              <table className="w-full mt-2 text-[10px]">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-1.5 text-left text-slate-500 font-bold uppercase text-[8.5px]">Installment / 期数</th>
                    <th className="py-1.5 text-left text-slate-500 font-bold uppercase text-[8.5px]">Due Date / 到期日</th>
                    <th className="py-1.5 text-right text-slate-500 font-bold uppercase text-[8.5px]">Days Overdue / 逾期天数</th>
                    <th className="py-1.5 text-right text-slate-500 font-bold uppercase text-[8.5px]">Amount Due / 应付金额</th>
                  </tr>
                </thead>
                <tbody>
                  {overdueInstallments.map((inst) => {
                    const owed = Math.max(0, inst.amount + inst.lateFeeCharged - (inst.paidAmount || 0));
                    return (
                      <tr key={inst.monthNumber} className="border-b border-slate-100">
                        <td className="py-1.5 text-slate-700 font-semibold">
                          {inst.monthNumber === 0 ? 'Downpayment (头期)' : `Month #${inst.monthNumber}`}
                        </td>
                        <td className="py-1.5 text-slate-600 font-mono">{inst.dueDate}</td>
                        <td className="py-1.5 text-right text-rose-600 font-mono font-bold">{daysBetween(inst.dueDate, sessionDate)}d</td>
                        <td className="py-1.5 text-right text-slate-900 font-mono font-bold">{formatRM(owed)}</td>
                      </tr>
                    );
                  })}
                  {totalLateFees > 0 && (
                    <tr className="border-b border-slate-100">
                      <td className="py-1.5 text-slate-600" colSpan={3}>Accumulated Late Payment Surcharge / 累计逾期滞纳金</td>
                      <td className="py-1.5 text-right font-mono font-semibold text-rose-600">{formatRM(totalLateFees)}</td>
                    </tr>
                  )}
                  <tr>
                    <td className="py-2 text-slate-900 font-black uppercase text-[9px]" colSpan={3}>Total Overdue Outstanding / 逾期应付总额</td>
                    <td className="py-2 text-right font-mono font-black text-rose-700 text-[12px]">{formatRM(overdueOutstanding)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between mt-8 pt-4 border-t border-dashed border-slate-200">
              <p className="text-[8px] text-slate-350 font-mono max-w-[300px] text-right leading-snug">
                This is a system-generated collection notice based on the overdue installment(s) listed above as of {sessionDate}. Please disregard if payment has already been made.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
