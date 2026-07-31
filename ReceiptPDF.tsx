import React, { useEffect } from 'react';
import { Customer, InstallmentPlan, RepaymentInstallment } from '../types';
import { formatRM } from '../utils/calc';
import { X, Printer, CheckCircle2 } from 'lucide-react';

interface ReceiptPDFProps {
  customer: Customer;
  plan: InstallmentPlan;
  installment: RepaymentInstallment;
  headerCompanyName?: string;
  headerCompanyPhone?: string;
  logoUrl?: string;
  onClose: () => void;
}

export const ReceiptPDF: React.FC<ReceiptPDFProps> = ({
  customer,
  plan,
  installment,
  headerCompanyName,
  headerCompanyPhone,
  logoUrl,
  onClose,
}) => {
  const companyName = headerCompanyName || 'CRE CREDIT & LEASING';
  const companyPhone = headerCompanyPhone || '+6012-345 6789';

  const totalDue = installment.amount + installment.lateFeeCharged;
  const paidAmount = installment.paidAmount || 0;
  const remaining = Math.max(0, totalDue - paidAmount);
  const receiptNo = `RCPT-${customer.code}-${installment.monthNumber === 0 ? 'DP' : installment.monthNumber}-${plan.id.slice(-4).toUpperCase()}`;

  useEffect(() => {
    document.body.classList.add('cre-print-mode');
    return () => document.body.classList.remove('cre-print-mode');
  }, []);

  useEffect(() => {
    const element = document.getElementById('receipt-a4');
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
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            Installment Receipt / 还款收据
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
            id="receipt-a4"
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
                <span className="text-[8px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 uppercase tracking-widest rounded-md">
                  Official Payment Receipt
                </span>
                <p className="text-[8px] text-slate-400 font-mono font-bold mt-1.5">
                  Issued: {new Date().toISOString().split('T')[0]}
                </p>
              </div>
            </div>

            {/* Receipt meta */}
            <div className="grid grid-cols-2 gap-4 mb-5">
              <div className="bg-slate-50/60 border border-slate-150 rounded-xl p-3">
                <span className="text-[7.5px] text-slate-400 font-bold block uppercase tracking-wider mb-1">Receipt No / 收据编号</span>
                <p className="text-[11px] font-black text-slate-900 font-mono">{receiptNo}</p>
              </div>
              <div className="bg-slate-50/60 border border-slate-150 rounded-xl p-3">
                <span className="text-[7.5px] text-slate-400 font-bold block uppercase tracking-wider mb-1">Installment / 期数</span>
                <p className="text-[11px] font-black text-slate-900 font-mono">
                  {installment.monthNumber === 0 ? 'Downpayment (头期)' : `Month #${installment.monthNumber}`}
                </p>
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

            {/* Payment breakdown */}
            <div className="mb-5">
              <span className="text-[7.5px] text-slate-400 font-extrabold block uppercase tracking-wider mb-1.5 border-b border-slate-150 pb-1">
                Payment Breakdown / 付款明细
              </span>
              <table className="w-full mt-2 text-[10.5px]">
                <tbody>
                  <tr className="border-b border-slate-100">
                    <td className="py-1.5 text-slate-600">Due Date / 到期日</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-slate-800">{installment.dueDate}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1.5 text-slate-600">Installment Amount / 分期金额</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-slate-800">{formatRM(installment.amount)}</td>
                  </tr>
                  {installment.lateFeeCharged > 0 && (
                    <tr className="border-b border-slate-100">
                      <td className="py-1.5 text-slate-600">Late Payment Surcharge / 逾期滞纳金</td>
                      <td className="py-1.5 text-right font-mono font-semibold text-rose-600">+{formatRM(installment.lateFeeCharged)}</td>
                    </tr>
                  )}
                  <tr className="border-b border-slate-100">
                    <td className="py-1.5 text-slate-600 font-bold">Total Due / 应付总额</td>
                    <td className="py-1.5 text-right font-mono font-bold text-slate-900">{formatRM(totalDue)}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1.5 text-emerald-700 font-bold">Amount Paid / 已支付金额</td>
                    <td className="py-1.5 text-right font-mono font-bold text-emerald-700">{formatRM(paidAmount)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-slate-600 font-bold">Remaining Balance / 剩余余额</td>
                    <td className="py-1.5 text-right font-mono font-bold text-slate-900">{formatRM(remaining)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Status stamp */}
            <div className="flex items-center justify-between mt-8 pt-4 border-t border-dashed border-slate-200">
              <div>
                <span
                  className={`inline-block text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border-2 ${
                    installment.status === 'Paid'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                      : 'bg-amber-50 border-amber-500 text-amber-700'
                  }`}
                >
                  {installment.status === 'Paid' ? 'FULLY SETTLED (已全额结清)' : `PARTIALLY PAID (部分已付)`}
                </span>
                {installment.paidDate && (
                  <p className="text-[9px] text-slate-400 font-mono mt-1.5">Payment logged on: {installment.paidDate}</p>
                )}
              </div>
              <p className="text-[8px] text-slate-350 font-mono max-w-[180px] text-right leading-snug">
                This is a system-generated receipt for the installment listed above. Retain for your own records.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
