import React, { useEffect } from 'react';
import { Customer, InstallmentPlan, EarlyTermination } from '../types';
import { formatRM } from '../utils/calc';
import { X, Printer, AlertTriangle } from 'lucide-react';

interface EarlyTerminationPDFProps {
  customer: Customer;
  plan: InstallmentPlan;
  termination: EarlyTermination;
  headerCompanyName?: string;
  headerCompanyPhone?: string;
  logoUrl?: string;
  onClose: () => void;
}

export const EarlyTerminationPDF: React.FC<EarlyTerminationPDFProps> = ({
  customer,
  plan,
  termination,
  headerCompanyName,
  headerCompanyPhone,
  logoUrl,
  onClose,
}) => {
  const companyName = headerCompanyName || 'CRE CREDIT & LEASING';
  const companyPhone = headerCompanyPhone || '+6012-345 6789';
  const noticeNo = `ET-${customer.code}-${plan.id.slice(-5).toUpperCase()}`;

  useEffect(() => {
    document.body.classList.add('cre-print-mode');
    return () => document.body.classList.remove('cre-print-mode');
  }, []);

  useEffect(() => {
    const element = document.getElementById('early-termination-a4');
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
    <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-[70] flex items-center justify-center p-4 print:hidden">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden soft-card-shadow">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            Early Termination Notice / 提前终止协议通知
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Download / Print PDF</span>
            </button>
            <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-full hover:bg-slate-50 transition-all">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#FAF9F5]/40 p-4">
          <div
            id="early-termination-a4"
            className="print-page mx-auto w-full max-w-[210mm] bg-white text-slate-900 p-8 md:p-10 shadow-xl border border-slate-200 rounded-[24px] font-sans text-left leading-relaxed text-sm relative"
          >
            {/* Header */}
            <div className="border-b-2 border-slate-900 pb-4 mb-5 flex justify-between items-center">
              <div className="flex items-center gap-3">
                {logoUrl ? (
                  <img src={logoUrl} alt="Logo" className="w-12 h-12 object-contain rounded-xl border border-pink-200 bg-white p-1 shadow-xs" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#D0FAFB] via-[#FFF0F7] to-[#E1EEFF] flex items-center justify-center font-extrabold text-xs text-slate-900 border border-pink-200">CRE</div>
                )}
                <div>
                  <h1 className="text-base font-extrabold tracking-tight text-slate-900 uppercase">{companyName}</h1>
                  {companyPhone && <p className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold">Contact: {companyPhone}</p>}
                </div>
              </div>
              <div className="text-right">
                <span className="text-[8px] font-extrabold text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-1 uppercase tracking-widest rounded-md">
                  Early Settlement Notice / 提前结清通知
                </span>
                <p className="text-[8px] text-slate-400 font-mono font-bold mt-1.5">Issued: {termination.triggeredDate}</p>
              </div>
            </div>

            {/* Notice meta */}
            <div className="grid grid-cols-2 gap-4 mb-5">
              <div className="bg-slate-50/60 border border-slate-150 rounded-xl p-3">
                <span className="text-[7.5px] text-slate-400 font-bold block uppercase tracking-wider mb-1">Notice No / 通知编号</span>
                <p className="text-[11px] font-black text-slate-900 font-mono">{noticeNo}</p>
              </div>
              <div className="bg-rose-50/60 border border-rose-150 rounded-xl p-3">
                <span className="text-[7.5px] text-rose-600 font-bold block uppercase tracking-wider mb-1">Payment Deadline / 还款期限</span>
                <p className="text-[11px] font-black text-rose-700 font-mono">⚠ {termination.paymentDeadline} (2 Days)</p>
              </div>
            </div>

            {/* Customer info */}
            <div className="mb-5">
              <span className="text-[7.5px] text-slate-400 font-extrabold block uppercase tracking-wider mb-1.5 border-b border-slate-150 pb-1">
                Borrower Information / 借款人资料
              </span>
              <div className="grid grid-cols-2 gap-2 mt-2 text-[10px]">
                <p><span className="text-slate-400 font-bold uppercase">Name:</span> <span className="font-bold text-slate-900">{customer.name}</span></p>
                <p><span className="text-slate-400 font-bold uppercase">Code:</span> <span className="font-bold text-slate-900 font-mono">{customer.code}</span></p>
                <p><span className="text-slate-400 font-bold uppercase">IC Number:</span> <span className="font-bold text-slate-900 font-mono">{customer.icNumber}</span></p>
                <p><span className="text-slate-400 font-bold uppercase">Phone:</span> <span className="font-bold text-slate-900 font-mono">{customer.phoneNumber}</span></p>
              </div>
            </div>

            {/* Settlement Calculation Breakdown */}
            <div className="mb-5">
              <span className="text-[7.5px] text-slate-400 font-extrabold block uppercase tracking-wider mb-1.5 border-b border-slate-150 pb-1">
                Early Settlement Calculation / 提前结清计算明细
              </span>
              <table className="w-full mt-2 text-[10.5px]">
                <tbody>
                  <tr className="border-b border-slate-100 bg-rose-50/30">
                    <td className="py-2 px-2 text-rose-700 font-bold">① Overdue Fee (逾期费用)</td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-rose-700">+ {formatRM(termination.overdueCharge)}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-2 px-2 text-slate-700">② Remaining Loan Principal (剩余贷款本金)</td>
                    <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">+ {formatRM(termination.remainingPrincipal)}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-2 px-2 text-slate-700">③ Accrued Interest (已产生的利息)</td>
                    <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">+ {formatRM(termination.accruedInterest)}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="py-2 px-2 text-blue-700 font-semibold">④ Less: Unexpired Future Interest (未到期剩余利息)</td>
                    <td className="py-2 px-2 text-right font-mono font-semibold text-blue-700">- {formatRM(termination.unexpiredInterest)}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-2 px-2 text-slate-500 italic">⑤ Penalty Fee (违约金)</td>
                    <td className="py-2 px-2 text-right font-mono text-slate-400">RM 0.00 (Waived)</td>
                  </tr>
                  <tr className="bg-rose-50">
                    <td className="py-3 px-2 text-rose-900 font-extrabold text-[12px]">TOTAL SETTLEMENT AMOUNT / 结清总金额</td>
                    <td className="py-3 px-2 text-right font-mono font-extrabold text-rose-700 text-[13px]">{formatRM(termination.totalSettlement)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Payment notice */}
            <div className="mb-5 p-4 bg-amber-50 border-2 border-amber-400 rounded-2xl">
              <p className="text-[10px] font-extrabold text-amber-900 uppercase tracking-wider mb-1">⚠ URGENT PAYMENT NOTICE / 紧急还款通知</p>
              <p className="text-[10px] text-amber-800 leading-relaxed">
                The borrower <strong>{customer.name}</strong> is required to repay the full settlement amount of 
                <strong className="text-rose-700"> {formatRM(termination.totalSettlement)}</strong> within 
                <strong> 2 days</strong> from the termination date (<strong>{termination.triggeredDate}</strong>). 
                The payment deadline is <strong className="text-rose-700">{termination.paymentDeadline}</strong>.
                No penalty fee (违约金) is charged for early settlement.
              </p>
            </div>

            {/* Status */}
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-dashed border-slate-200">
              <span className={`inline-block text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border-2 ${
                termination.paid
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                  : 'bg-rose-50 border-rose-500 text-rose-700'
              }`}>
                {termination.paid ? `SETTLED ON ${termination.paidDate}` : `AWAITING PAYMENT — DUE ${termination.paymentDeadline}`}
              </span>
              <p className="text-[8px] text-slate-350 font-mono max-w-[180px] text-right leading-snug">
                This is an official early termination settlement notice. Retain for your records.
              </p>
            </div>

            {/* Signatures */}
            <div className="mt-8 grid grid-cols-2 gap-6 text-center">
              <div>
                <div className="border-b border-slate-300 h-10 w-full mx-auto max-w-[140px]" />
                <p className="font-bold text-[9px] text-slate-800 mt-2 uppercase">{customer.name}</p>
                <p className="text-[7.5px] text-slate-400 uppercase tracking-widest font-bold">Borrower Signature / 借款人签名</p>
              </div>
              <div>
                <div className="border-b border-slate-300 h-10 w-full mx-auto max-w-[140px]" />
                <p className="font-bold text-[9px] text-slate-800 mt-2 uppercase">{companyName}</p>
                <p className="text-[7.5px] text-slate-400 uppercase tracking-widest font-bold">Authorized Officer / 授权负责人</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
