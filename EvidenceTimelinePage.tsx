import React, { useState, useRef } from 'react';
import { Customer, InstallmentPlan, EvidenceTimelineEntry, ExtraFeeItem, UserRole } from '../types';
import { formatRM } from '../utils/calc';
import {
  Clock, Plus, X, ImagePlus, Download, Trash2, Ticket, AlertTriangle, FileText, CalendarDays
} from 'lucide-react';

interface EvidenceTimelinePageProps {
  customer: Customer;
  plan: InstallmentPlan;
  role: UserRole;
  onAddTimelineEntry: (entry: { date: string; title: string; note: string; images: string[]; color?: string }) => void;
  onDeleteTimelineEntry: (entryId: string) => void;
  headerCompanyName?: string;
  logoUrl?: string;
}

interface UnifiedEvent {
  id: string;
  date: string;
  title: string;
  note: string;
  images: string[];
  source: 'fee' | 'timeline';
  amount?: number;
  color?: string;
  paid?: boolean;
}

const TIMELINE_COLOR_PRESETS = [
  { name: 'Rose', value: '#fb7185' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Sky', value: '#38bdf8' },
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Violet', value: '#a855f7' },
  { name: 'Slate', value: '#64748b' },
];
const DEFAULT_TIMELINE_COLOR = TIMELINE_COLOR_PRESETS[0].value;

export const EvidenceTimelinePage: React.FC<EvidenceTimelinePageProps> = ({
  customer,
  plan,
  role,
  onAddTimelineEntry,
  onDeleteTimelineEntry,
  headerCompanyName,
  logoUrl,
}) => {
  const isReadOnly = role === 'Viewer';

  const [showAddModal, setShowAddModal] = useState(false);
  const [entryDate, setEntryDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [entryTitle, setEntryTitle] = useState('');
  const [entryNote, setEntryNote] = useState('');
  const [entryImages, setEntryImages] = useState<string[]>([]);
  const [entryColor, setEntryColor] = useState<string>(DEFAULT_TIMELINE_COLOR);
  const [errorText, setErrorText] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const feeEvents: UnifiedEvent[] = (plan.extraFees || [])
    .filter((f: ExtraFeeItem) => f.evidenceImages && f.evidenceImages.length > 0)
    .map((f) => ({
      id: `fee-${f.id}`,
      date: f.date,
      title: `Surcharge Applied: ${f.reason}`,
      note: `System-recorded extra fee/surcharge of ${formatRM(f.amount)} was applied to this account.`,
      images: f.evidenceImages || [],
      source: 'fee',
      amount: f.amount,
      paid: f.paid,
    }));

  const timelineEvents: UnifiedEvent[] = (plan.evidenceTimeline || []).map((t: EvidenceTimelineEntry) => ({
    id: t.id,
    date: t.date,
    title: t.title,
    note: t.note,
    images: t.images || [],
    source: 'timeline',
    color: t.color || DEFAULT_TIMELINE_COLOR,
  }));

  const allEvents = [...feeEvents, ...timelineEvents].sort((a, b) => a.date.localeCompare(b.date));

  const resetModal = () => {
    setEntryDate(new Date().toISOString().slice(0, 10));
    setEntryTitle('');
    setEntryNote('');
    setEntryImages([]);
    setEntryColor(DEFAULT_TIMELINE_COLOR);
    setErrorText('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).slice(0, 5 - entryImages.length).forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setEntryImages((prev) => (prev.length >= 5 ? prev : [...prev, reader.result as string]));
        }
      };
      reader.readAsDataURL(file);
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveImage = (idx: number) => {
    setEntryImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    if (!entryDate) {
      setErrorText('Please choose a date for this event.');
      return;
    }
    if (!entryTitle.trim()) {
      setErrorText('Please give this timeline entry a short title.');
      return;
    }
    if (!entryNote.trim()) {
      setErrorText('Please write a short explanation/note for this event.');
      return;
    }
    onAddTimelineEntry({ date: entryDate, title: entryTitle.trim(), note: entryNote.trim(), images: entryImages, color: entryColor });
    setShowAddModal(false);
    resetModal();
  };

  const handleDownloadPDF = () => {
    const element = document.getElementById('evidence-timeline-a4');
    if (!element) return;
    const originalParent = element.parentElement!;
    const originalNextSibling = element.nextSibling;
    document.body.appendChild(element);
    document.body.classList.add('cre-print-mode');
    const restore = () => {
      if (originalNextSibling) originalParent.insertBefore(element, originalNextSibling);
      else originalParent.appendChild(element);
      document.body.classList.remove('cre-print-mode');
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
  };

  return (
    <div className="bg-white/80 backdrop-blur-md rounded-3xl border border-slate-200/50 p-6 soft-card-shadow relative text-left">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-100 pb-5 mb-6">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 tracking-tight flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-400" />
            <span>Evidence Timeline (证据记录时间线)</span>
          </h3>
          <p className="text-[11.5px] text-slate-500 mt-1 font-sans font-light">
            Case history and supporting evidence for {customer.name} ({customer.code}) — write your own notes freely.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 mt-4 md:mt-0 font-sans">
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer flex items-center gap-1.5 transition-all hover:-translate-y-0.5"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() => !isReadOnly && setShowAddModal(true)}
            disabled={isReadOnly}
            className={`px-4 py-2 rounded-xl text-xs font-medium border border-rose-200/85 bg-[#faf0f5]/85 hover:bg-rose-100/50 text-rose-700 cursor-pointer flex items-center gap-1.5 transition-all hover:-translate-y-0.5 ${
              isReadOnly ? 'opacity-50 cursor-not-allowed' : 'soft-button-pink-shadow'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Add Timeline Entry</span>
          </button>
        </div>
      </div>

      {/* On-screen timeline (interactive) */}
      {allEvents.length === 0 ? (
        <div className="text-center py-14 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
          <Clock className="w-9 h-9 text-slate-300 mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-slate-700">No timeline entries yet</h4>
          <p className="text-xs text-slate-400 mt-1">Add your first entry to start building a case history for this account.</p>
        </div>
      ) : (
        <div className="relative pl-6 space-y-6">
          <div className="absolute left-[7px] top-2 bottom-2 w-px bg-slate-200" />
          {allEvents.map((ev) => (
            <div key={ev.id} className="relative">
              <div
                className="absolute -left-6 top-1 w-3.5 h-3.5 rounded-full border-2 border-white shadow"
                style={{ backgroundColor: ev.source === 'fee' ? '#fbbf24' : (ev.color || DEFAULT_TIMELINE_COLOR) }}
              />
              <div className="bg-slate-50/60 border border-slate-150 rounded-2xl p-4" style={{ borderLeft: `3px solid ${ev.source === 'fee' ? '#fbbf24' : (ev.color || DEFAULT_TIMELINE_COLOR)}` }}>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    {ev.source === 'fee' ? (
                      <Ticket className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: ev.color || DEFAULT_TIMELINE_COLOR }} />
                    )}
                    <span className="text-xs font-bold text-slate-800">{ev.title}</span>
                    {ev.amount != null && (
                      <span className="text-[10px] font-mono font-bold text-amber-700 bg-amber-100/60 px-1.5 py-0.5 rounded-md">
                        +{formatRM(ev.amount)}
                      </span>
                    )}
                    {ev.source === 'fee' && (
                      <span
                        className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${
                          ev.paid
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-rose-50 border-rose-200 text-rose-600'
                        }`}
                      >
                        {ev.paid ? 'Paid' : 'Unpaid'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                      <CalendarDays className="w-3 h-3" /> {ev.date}
                    </span>
                    {ev.source === 'timeline' && !isReadOnly && (
                      <button
                        type="button"
                        onClick={() => onDeleteTimelineEntry(ev.id)}
                        className="text-slate-300 hover:text-rose-500 transition-colors cursor-pointer"
                        title="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-600 mt-2 font-sans leading-relaxed whitespace-pre-wrap">{ev.note}</p>
                {ev.images.length > 0 && (
                  <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                    {ev.images.map((img, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setPreviewImage(img)}
                        className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 hover:border-slate-400 transition-all cursor-pointer shrink-0"
                      >
                        <img src={img} alt={`evidence-${i}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox preview */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[60] flex items-center justify-center p-6"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-2xl max-h-[85vh]">
            <img src={previewImage} alt="evidence preview" className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl border-4 border-white" />
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-3 -right-3 bg-white rounded-full p-1.5 shadow-md cursor-pointer"
            >
              <X className="w-4 h-4 text-slate-700" />
            </button>
          </div>
        </div>
      )}

      {/* Add Timeline Entry Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Clock className="w-4 h-4 text-rose-500" />
                Add Timeline Entry (自定义记录)
              </h4>
              <button type="button" onClick={() => { setShowAddModal(false); resetModal(); }} className="cursor-pointer text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1.5">Date:</label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-205 rounded-xl focus:outline-none focus:border-slate-400 bg-slate-50/50 focus:bg-white transition-all text-slate-805 font-medium"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1.5">Title:</label>
              <input
                type="text"
                placeholder="e.g. Called customer regarding late payment"
                value={entryTitle}
                onChange={(e) => setEntryTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-sans border border-slate-205 rounded-xl focus:outline-none focus:border-slate-400 bg-slate-50/50 focus:bg-white transition-all text-slate-805 font-medium"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1.5">Explanation / Notes (自己写的备注):</label>
              <textarea
                placeholder="Write in your own words what happened, why the charge/action was taken, etc."
                value={entryNote}
                onChange={(e) => setEntryNote(e.target.value)}
                rows={4}
                className="w-full px-3.5 py-2.5 text-xs font-sans border border-slate-205 rounded-xl focus:outline-none focus:border-slate-400 bg-slate-50/50 focus:bg-white transition-all text-slate-805 font-medium resize-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1.5">Timeline Color (自己选颜色):</label>
              <div className="flex items-center gap-2 flex-wrap">
                {TIMELINE_COLOR_PRESETS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.name}
                    onClick={() => setEntryColor(c.value)}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-all ${
                      entryColor === c.value ? 'border-slate-800 scale-110' : 'border-white shadow'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
                <input
                  type="color"
                  value={entryColor}
                  onChange={(e) => setEntryColor(e.target.value)}
                  title="Custom color"
                  className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer bg-transparent p-0.5"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1.5">Evidence Images (最多5张):</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={entryImages.length >= 5}
                className={`w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 text-xs font-medium text-slate-500 hover:border-rose-300 hover:text-rose-600 hover:bg-rose-50/40 transition-all cursor-pointer ${
                  entryImages.length >= 5 ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                <ImagePlus className="w-4 h-4" />
                <span>{entryImages.length >= 5 ? 'Max 5 images reached' : 'Upload photos / screenshots'}</span>
              </button>
              {entryImages.length > 0 && (
                <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                  {entryImages.map((img, idx) => (
                    <div key={idx} className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                      <img src={img} alt={`ev-${idx}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        className="absolute top-0.5 right-0.5 bg-rose-500 hover:bg-rose-600 rounded-full p-0.5 cursor-pointer shadow-sm"
                      >
                        <X className="w-2.5 h-2.5 text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {errorText && (
              <div className="p-3 bg-rose-50 border border-rose-150 text-rose-800 rounded-xl font-medium flex items-center gap-1.5 font-sans text-xs">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{errorText}</span>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-3.5 border-t border-slate-100 font-sans">
              <button
                type="button"
                onClick={() => { setShowAddModal(false); resetModal(); }}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
              >
                Save Entry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden printable A4 timeline document, used only for PDF/print export */}
      <div id="evidence-timeline-a4" className="hidden">
        <div className="w-[210mm] min-h-[297mm] bg-white p-[14mm] font-sans text-slate-900">
          <div className="flex items-center justify-between border-b-2 border-slate-800 pb-4 mb-6">
            <div className="flex items-center gap-3">
              {logoUrl && <img src={logoUrl} alt="logo" className="w-12 h-12 object-contain" />}
              <div>
                <h1 className="text-lg font-extrabold tracking-tight">{headerCompanyName || 'CRE CREDIT & LEASING'}</h1>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest">Evidence & Case Timeline Record</p>
              </div>
            </div>
            <div className="text-right text-[10px] text-slate-500">
              <p>Generated: {new Date().toISOString().slice(0, 10)}</p>
              <p>Account: {customer.code}</p>
            </div>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="block text-[9px] uppercase text-slate-400 font-bold">Customer Name</span>
              <span className="font-semibold">{customer.name}</span>
            </div>
            <div>
              <span className="block text-[9px] uppercase text-slate-400 font-bold">IC Number</span>
              <span className="font-semibold">{customer.icNumber}</span>
            </div>
          </div>

          <h2 className="text-xs font-bold uppercase tracking-widest border-b border-slate-300 pb-2 mb-4">Chronological Timeline</h2>

          <div className="space-y-5">
            {allEvents.length === 0 && (
              <p className="text-xs text-slate-400 italic">No timeline entries recorded for this account.</p>
            )}
            {allEvents.map((ev, idx) => (
              <div key={ev.id} className="pl-4 pb-1" style={{ breakInside: 'avoid', borderLeft: `2px solid ${ev.source === 'fee' ? '#fbbf24' : (ev.color || DEFAULT_TIMELINE_COLOR)}` }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{idx + 1}. {ev.title}</span>
                  <span className="text-[10px] font-mono text-slate-500">{ev.date}</span>
                </div>
                {ev.amount != null && (
                  <p className="text-[10px] font-mono text-amber-700 mt-0.5 flex items-center gap-1.5">
                    <span>Amount: +{formatRM(ev.amount)}</span>
                    <span
                      className="text-[8px] font-extrabold uppercase tracking-wider px-1.5 rounded-full border"
                      style={{
                        color: ev.paid ? '#047857' : '#e11d48',
                        borderColor: ev.paid ? '#a7f3d0' : '#fecdd3',
                        backgroundColor: ev.paid ? '#ecfdf5' : '#fff1f2',
                      }}
                    >
                      {ev.paid ? 'Paid' : 'Unpaid'}
                    </span>
                  </p>
                )}
                <p className="text-[11px] text-slate-700 mt-1 leading-relaxed whitespace-pre-wrap">{ev.note}</p>
                {ev.images.length > 0 && (
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {ev.images.map((img, i) => (
                      <img key={i} src={img} alt={`ev-${i}`} className="w-20 h-20 object-cover rounded border border-slate-300" />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-10 pt-4 border-t border-slate-300 text-[9px] text-slate-400 text-center">
            This document is generated for internal record-keeping purposes and is not part of the printed loan contract.
          </div>
        </div>
      </div>
    </div>
  );
};
