import clsx from 'clsx';
import { useUIStore, type TabName } from '../../store';

interface NavItem {
  id: TabName;
  label: string;
  icon: (active: boolean) => React.ReactNode;
}

const navItems: NavItem[] = [
  {
    id: 'home',
    label: 'Home',
    icon: (active) => (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
        <path
          d="M3 9.5L11 3l8 6.5V19a1 1 0 0 1-1 1H14v-5H8v5H4a1 1 0 0 1-1-1V9.5Z"
          fill={active ? 'var(--brand)' : 'none'}
          stroke={active ? 'var(--brand)' : 'var(--mute)'}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'entries',
    label: 'Entries',
    icon: (active) => (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
        <rect
          x="3"
          y="3"
          width="16"
          height="16"
          rx="3"
          fill={active ? 'var(--tint)' : 'none'}
          stroke={active ? 'var(--brand)' : 'var(--mute)'}
          strokeWidth="1.8"
        />
        <line x1="7" y1="8" x2="15" y2="8" stroke={active ? 'var(--brand)' : 'var(--mute)'} strokeWidth="1.6" strokeLinecap="round" />
        <line x1="7" y1="11" x2="15" y2="11" stroke={active ? 'var(--brand)' : 'var(--mute)'} strokeWidth="1.6" strokeLinecap="round" />
        <line x1="7" y1="14" x2="11" y2="14" stroke={active ? 'var(--brand)' : 'var(--mute)'} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'plan',
    label: 'Plan',
    icon: (active) => (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
        <rect
          x="3"
          y="5"
          width="16"
          height="14"
          rx="2.5"
          fill={active ? 'var(--tint)' : 'none'}
          stroke={active ? 'var(--brand)' : 'var(--mute)'}
          strokeWidth="1.8"
        />
        <line x1="7" y1="2" x2="7" y2="7" stroke={active ? 'var(--brand)' : 'var(--mute)'} strokeWidth="1.8" strokeLinecap="round" />
        <line x1="15" y1="2" x2="15" y2="7" stroke={active ? 'var(--brand)' : 'var(--mute)'} strokeWidth="1.8" strokeLinecap="round" />
        <line x1="6" y1="12" x2="10" y2="12" stroke={active ? 'var(--brand)' : 'var(--mute)'} strokeWidth="1.5" strokeLinecap="round" />
        <path d="M12 12l1.5 1.5L16 10" stroke={active ? 'var(--brand)' : 'var(--mute)'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'reports',
    label: 'Reports',
    icon: (active) => (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
        <rect x="3" y="11" width="4" height="8" rx="1" fill={active ? 'var(--brand)' : 'var(--mute)'} />
        <rect x="9" y="7" width="4" height="12" rx="1" fill={active ? 'var(--brand)' : 'var(--mute)'} opacity={active ? 1 : 0.6} />
        <rect x="15" y="3" width="4" height="16" rx="1" fill={active ? 'var(--brand)' : 'var(--mute)'} opacity={active ? 1 : 0.4} />
      </svg>
    ),
  },
  {
    id: 'more',
    label: 'More',
    icon: (active) => (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
        <circle cx="5" cy="11" r="1.5" fill={active ? 'var(--brand)' : 'var(--mute)'} />
        <circle cx="11" cy="11" r="1.5" fill={active ? 'var(--brand)' : 'var(--mute)'} />
        <circle cx="17" cy="11" r="1.5" fill={active ? 'var(--brand)' : 'var(--mute)'} />
      </svg>
    ),
  },
];

interface BottomNavProps {
  onAddExpense?: () => void;
}

export default function BottomNav({ onAddExpense }: BottomNavProps) {
  const { tab, sub, setTab, setSub, setSheet } = useUIStore();

  const handleFab = () => {
    if (onAddExpense) {
      onAddExpense();
    } else {
      setSheet({ type: 'add-transaction', data: { defaultType: 'expense' } });
    }
  };

  return (
    <nav className="flex-shrink-0 bg-[var(--card)] border-t border-[var(--line)] safe-bottom relative z-20">
      <div className="flex items-stretch h-16">
        {/* Home + Entries */}
        {navItems.slice(0, 2).map((item) => {
          const active = tab === item.id && !sub;
          return (
            <button
              key={item.id}
              onClick={() => { setTab(item.id); setSub(null); }}
              className={clsx(
                'flex-1 flex flex-col items-center justify-center gap-0.5 transition-colors',
                active ? 'text-[var(--brand)]' : 'text-[var(--mute)]',
              )}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
            >
              <div
                className={clsx(
                  'rounded-xl px-3 py-1 transition-colors',
                  active ? 'bg-[var(--tint)]' : '',
                )}
              >
                {item.icon(active)}
              </div>
              <span
                className={clsx(
                  'text-[11px] font-medium',
                  active ? 'text-[var(--brand)]' : 'text-[var(--mute)]',
                )}
              >
                {item.label}
              </span>
            </button>
          );
        })}

        {/* FAB — center */}
        <div className="flex-shrink-0 w-16 flex items-center justify-center relative">
          <button
            onClick={handleFab}
            className="w-14 h-14 rounded-full bg-[var(--amber)] shadow-lg flex items-center justify-center active:scale-95 transition-transform -mt-5"
            aria-label="Add expense"
          >
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <line x1="14" y1="6" x2="14" y2="22" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="6" y1="14" x2="22" y2="14" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Plan + Reports + More */}
        {navItems.slice(2).map((item) => {
          const active = tab === item.id && !sub;
          return (
            <button
              key={item.id}
              onClick={() => { setTab(item.id); setSub(null); }}
              className={clsx(
                'flex-1 flex flex-col items-center justify-center gap-0.5 transition-colors',
                active ? 'text-[var(--brand)]' : 'text-[var(--mute)]',
              )}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
            >
              <div
                className={clsx(
                  'rounded-xl px-3 py-1 transition-colors',
                  active ? 'bg-[var(--tint)]' : '',
                )}
              >
                {item.icon(active)}
              </div>
              <span
                className={clsx(
                  'text-[11px] font-medium',
                  active ? 'text-[var(--brand)]' : 'text-[var(--mute)]',
                )}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
