import { useQuery } from '@tanstack/react-query';
import { plans } from '../../lib/api';
import { useUIStore } from '../../store';
import { today, mkOf } from '../../lib/format';
import type { MonthlyPlan, Alert } from '../../types';

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  warning: { bg: 'bg-[var(--amtint)]', text: 'text-[var(--amber)]', label: 'Warning' },
  info: { bg: 'bg-[var(--tint)]', text: 'text-[var(--brand)]', label: 'Info' },
  error: { bg: 'bg-red-50', text: 'text-[var(--neg)]', label: 'Exceeded' },
};

export default function AlertsScreen() {
  const { setSub, setTab } = useUIStore();
  const mk = mkOf(today());

  const { data: plan, isLoading } = useQuery<MonthlyPlan | null>({
    queryKey: ['plan', mk],
    queryFn: async () => {
      try {
        return await plans.get(mk);
      } catch {
        return null;
      }
    },
  });

  const alerts: Alert[] = plan?.alerts ?? [];

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <button
          onClick={() => setSub(null)}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--page)] transition-colors text-[var(--mute)]"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="text-[20px] font-bold text-[var(--ink)]">Saving approvals</h1>
      </div>

      {isLoading && (
        <div className="flex justify-center py-8">
          <div className="w-5 h-5 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* Empty state */}
      {!isLoading && alerts.length === 0 && (
        <div className="mx-4 bg-[var(--card)] border border-[var(--line)] rounded-2xl px-4 py-8 flex flex-col items-center text-center">
          <span className="text-[40px] mb-3">✅</span>
          <p className="text-[15px] font-semibold text-[var(--ink)] mb-1">No alerts</p>
          <p className="text-[13px] text-[var(--mute)]">Your plan is on track. No saving changes waiting.</p>
        </div>
      )}

      {/* Alert cards */}
      {alerts.length > 0 && (
        <div className="flex flex-col gap-3 px-4">
          {alerts.map((alert, i) => {
            const style = STATUS_STYLES[alert.type] ?? STATUS_STYLES.info;
            return (
              <div
                key={i}
                className={`${style.bg} border rounded-2xl overflow-hidden ${
                  alert.type === 'error'
                    ? 'border-[var(--neg)]'
                    : alert.type === 'warning'
                    ? 'border-[var(--amber)]'
                    : 'border-[var(--brand)]'
                }`}
              >
                <div className="px-4 py-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${style.text} ${style.bg} border ${
                        alert.type === 'error' ? 'border-[var(--neg)]' : alert.type === 'warning' ? 'border-[var(--amber)]' : 'border-[var(--brand)]'
                      }`}
                    >
                      {style.label}
                    </span>
                    {alert.item_name && (
                      <span className="text-[12px] text-[var(--mute)]">{alert.item_name}</span>
                    )}
                  </div>
                  <p className="text-[13px] text-[var(--ink)] leading-snug">{alert.message}</p>
                  {alert.type === 'error' && (
                    <button
                      onClick={() => setTab('plan')}
                      className="mt-2.5 text-[12px] font-semibold text-white bg-[var(--neg)] px-3 py-1.5 rounded-lg"
                    >
                      Review saving change
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Note about alert levels */}
      <div className="mx-4 mt-4 bg-[var(--card)] border border-[var(--line)] rounded-xl px-4 py-3">
        <p className="text-[12px] font-semibold text-[var(--ink)] mb-1.5">Alert levels</p>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[var(--brand)]" />
            <span className="text-[12px] text-[var(--mute)]">Info — general plan information</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[var(--amber)]" />
            <span className="text-[12px] text-[var(--mute)]">Warning — approaching budget limit</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[var(--neg)]" />
            <span className="text-[12px] text-[var(--mute)]">Exceeded — over budget, approval needed</span>
          </div>
        </div>
      </div>
    </div>
  );
}
