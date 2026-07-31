import React, { useEffect } from 'react';
import { Customer, InstallmentPlan } from '../types';
import { formatRM } from '../utils/calc';
import { X, Printer, RefreshCw } from 'lucide-react';

interface RecurringFeePDFProps {
  customer: Customer;
  plan: InstallmentPlan;
  feeType: 'service_fee' | 'guarantor_fee';
  monthsElapsed: number;
  totalAccrued: number;
  totalPaid: number;
  headerCompanyName?: string;
  headerCompanyPhone?: string;
  logoUrl?: string;
  onClose: () => void;
}

export const RecurringFeePDF: React.FC<RecurringFeePDFProps> = ({
  customer,
  plan,
  feeType,
  monthsElapsed,
  totalAccrued,
  totalPaid,
  headerCompanyName,
  headerCompanyPhone,
  logoUrl,
  onClose,
}) => {
  const companyName = headerCompanyName || 'CRE CREDIT & LEASING';
  const companyPhone = headerCompanyPhone || '+6012-345 6789';
  const isService = feeType === 'service_fee';
  const feeAmount = isService
    ? (plan.input.monthlyServiceFeeAmount ?? 0)
    : (plan.input.subsidiaryGuarantorFeeAmount ?? 0);
  const feeName = isService
    ? 'Monthly Auto Service Fee (月度服务费)'
    : `Subsidiary Guarantor Fee — ${plan.input.subsidiaryGuarantorName || 'N/A'} (副公司担保费)`;
  const outstanding = Math.max(0, totalAccrued - totalPaid);
  const receiptNo = `RF-${isService ? 'MSF' : 'SGF'}-${customer.code}-${plan.id.slice(-4).toUpperCase()}`;

  useEffect(() => {
    document.body.classList.add('cre-print-mode');
    return () => document.body.classList.remove('cre-print-mode');
  }, []);

  useEffect(() => {
    const element = document.getElementById('recurring-fee-a4');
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
            <RefreshCw className="w-4 h-4 text-blue-500" />
            {isService ? 'Service Fee Statement' : 'Guarantor Fee Statement'}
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
            id="recurring-fee-a4"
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
                <span className={`text-[8px] font-extrabold px-2.5 py-1 uppercase tracking-widest rounded-md border ${
                  isService
                    ? 'text-blue-800 bg-blue-50 border-blue-200'
                    : 'text-purple-800 bg-purple-50 border-purple-200'
                }`}>
                  {isService ? 'Monthly Service Fee Statement' : 'Guarantor Fee Statement'}
                </span>
                <p className="text-[8px] text-slate-400 font-mono font-bold mt-1.5">Issued: {new Date().toISOString().split('T')[0]}</p>
              </div>
            </div>

            {/* Meta */}
            <div className="grid grid-cols-2 gap-4 mb-5">
              <div className="bg-slate-50/60 border border-slate-150 rounded-xl p-3">
                <span className="text-[7.5px] text-slate-400 font-bold block uppercase tracking-wider mb-1">Statement No / 账单编号</span>
                <p className="text-[11px] font-black text-slate-900 font-mono">{receiptNo}</p>
              </div>
              <div className="bg-slate-50/60 border border-slate-150 rounded-xl p-3">
                <span className="text-[7.5px] text-slate-400 font-bold block uppercase tracking-wider mb-1">Fee Type / 费用类型</span>
                <p className="text-[11px] font-black text-slate-900 font-mono">{isService ? 'Auto Service Fee' : 'Guarantor Fee'}</p>
              </div>
            </div>

            {/* Customer */}
            <div className="mb-5">
              <span className="text-[7.5px] text-slate-400 font-extrabold block uppercase tracking-wider mb-1.5 border-b border-slate-150 pb-1">Customer / 客户资料</span>
              <div className="grid grid-cols-2 gap-2 mt-2 text-[10px]">
                <p><span className="text-slate-400 font-bold uppercase">Name:</span> <span className="font-bold text-slate-900">{customer.name}</span></p>
                <p><span className="text-slate-400 font-bold uppercase">Code:</span> <span className="font-bold text-slate-900 font-mono">{customer.code}</span></p>
                {!isService && (
                  <p className="col-span-2"><span className="text-slate-400 font-bold uppercase">Guarantor Company:</span> <span className="font-bold text-slate-900">{plan.input.subsidiaryGuarantorName}</span></p>
                )}
              </div>
            </div>

            {/* Fee Breakdown */}
            <div className="mb-5">
              <span className="text-[7.5px] text-slate-400 font-extrabold block uppercase tracking-wider mb-1.5 border-b border-slate-150 pb-1">Fee Details / 费用明细</span>
              <table className="w-full mt-2 text-[10.5px]">
                <tbody>
                  <tr className="border-b border-slate-100">
                    <td className="py-1.5 text-slate-600">Fee Name / 费用名称</td>
                    <td className="py-1.5 text-right font-semibold text-slate-800">{feeName}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1.5 text-slate-600">Monthly Rate / 每月金额</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-slate-800">{formatRM(feeAmount)} / month</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1.5 text-slate-600">Months Elapsed / 已过月数</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-slate-800">{monthsElapsed} month(s)</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1.5 text-slate-600 font-bold">Total Accrued / 应付总额</td>
                    <td className="py-1.5 text-right font-mono font-bold text-slate-900">{formatRM(totalAccrued)}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1.5 text-emerald-700 font-bold">Total Paid / 已付金额</td>
                    <td className="py-1.5 text-right font-mono font-bold text-emerald-700">{formatRM(totalPaid)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 text-slate-600 font-bold">Outstanding / 未付余额</td>
                    <td className={`py-1.5 text-right font-mono font-bold ${outstanding > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{formatRM(outstanding)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Status */}
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-dashed border-slate-200">
              <span className={`inline-block text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border-2 ${
                outstanding <= 0
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                  : 'bg-amber-50 border-amber-500 text-amber-700'
              }`}>
                {outstanding <= 0 ? 'FULLY SETTLED (已结清)' : `OUTSTANDING: ${formatRM(outstanding)}`}
              </span>
              <p className="text-[8px] text-slate-350 font-mono max-w-[180px] text-right leading-snug">
                Official fee statement. Retain for your records.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
