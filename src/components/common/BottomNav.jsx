import { BarChart3, Flame, User } from 'lucide-react';

const TABS = [
  { id: 'today', label: 'Bugün', icon: Flame },
  { id: 'analytics', label: 'Analiz', icon: BarChart3 },
  { id: 'profile', label: 'Profil', icon: User },
];

export default function BottomNav({ activeTab, onChange }) {
  return (
    <nav
      aria-label="Ana Menü"
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 safe-bottom"
    >
      <div className="max-w-lg mx-auto px-4 pt-2 pb-1 grid grid-cols-3 gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition-colors ${
                isActive
                  ? 'text-emerald-600 bg-emerald-50/80 font-semibold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" strokeWidth={isActive ? 2.4 : 2} />
              <span className="text-xs">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
