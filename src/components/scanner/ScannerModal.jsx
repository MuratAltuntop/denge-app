import { useState } from 'react';
import { Camera, FileText, PenLine, ScanBarcode, X } from 'lucide-react';
import ImageScanner from './ImageScanner.jsx';
import TextScanner from './TextScanner.jsx';
import BarcodeScanner from './BarcodeScanner.jsx';
import ManualEntry from './ManualEntry.jsx';

const TABS = [
  { id: 'image', label: 'Fotoğraf', icon: Camera },
  { id: 'text', label: 'Metin', icon: FileText },
  { id: 'barcode', label: 'Barkod', icon: ScanBarcode },
  { id: 'manual', label: 'Manuel', icon: PenLine },
];

export default function ScannerModal({
  userId,
  initialTab = 'image',
  defaultCategory = 'snack',
  onClose,
  onAnalyzed,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">Öğün Ekle</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-100">
            {TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                    isActive
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 overflow-y-auto">
          {activeTab === 'image' && <ImageScanner onAnalyzed={onAnalyzed} />}
          {activeTab === 'text' && <TextScanner onAnalyzed={onAnalyzed} />}
          {activeTab === 'barcode' && <BarcodeScanner userId={userId} onAnalyzed={onAnalyzed} />}
          {activeTab === 'manual' && (
            <ManualEntry defaultCategory={defaultCategory} onSubmitManual={onAnalyzed} />
          )}
        </div>
      </div>
    </div>
  );
}
