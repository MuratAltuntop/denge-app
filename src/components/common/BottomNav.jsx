import { BarChart3, Flame, User } from 'lucide-react';

const TABS = [
  { id: 'today', label: 'Bugün', icon: Flame },
  { id: 'analytics', label: 'Analiz', icon: BarChart3 },
  { id: 'profile', label: 'Profil', icon: User },
];

export default function BottomNav({ activeTab, onChange }) {
  return (
    <div className="fixed bottom-0 inset-x-0 z-40 px-4 pb-3 pt-1 pointer-events-none safe-bottom">
      <nav
        aria-label="Ana Menü"
        className="max-w-md mx-auto pointer-events-auto bg-white/90 backdrop-blur-md border border-slate-200/80 shadow-lg shadow-slate-900/5 rounded-3xl p-1.5 grid grid-cols-3 gap-1.5"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs transition-all ${
                isActive
                  ? 'bg-emerald-600 text-white font-bold shadow-sm shadow-emerald-600/20'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/70 font-semibold'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={isActive ? 2.4 : 2} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
