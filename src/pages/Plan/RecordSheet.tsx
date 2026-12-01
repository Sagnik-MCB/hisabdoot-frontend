import { fmt, mLabel } from '../../lib/format';
import { startES } from '../../lib/calc';
import { Sheet } from '../../components/ui';
import type { MonthlyPlan } from '../../types';

// ─── Table row ────────────────────────────────────────────────────────────────

function TableRow({
  name,
  estimate,
  actual,
  suggestion,
  exceeded,
}: {
  name: string;
  estimate: number;
  actual: number;
  suggestion: number;
  exceeded: boolean;
}) {
  const over = actual > estimate;
  return (
    <tr className="border-b border-[var(--line)] last:border-0">
      <td className="py-2.5 pr-2 text-[13px] text-[var(--ink)] font-medium">
        {name}
        {exceeded && (
          <span className="ml-1 text-[10px] font-semibold text-[var(--neg)] bg-[#FDECEA] px-1.5 py-0.5 rounded-full">
            Over
          </span>
        )}
      </td>
      <td className="py-2.5 px-2 text-[13px] text-right num text-[var(--mute)]">
        {fmt(estimate)}
      </td>
      <td
        className={`py-2.5 px-2 text-[13px] text-right num font-semibold ${
          over ? 'text-[var(--neg)]' : 'text-[var(--ink)]'
        }`}
      >
        {fmt(actual)}
      </td>
      <td className="py-2.5 pl-2 text-[13px] text-right num text-[var(--brand)]">
        {fmt(suggestion)}
      </td>
    </tr>
  );
}

// ─── Main sheet ───────────────────────────────────────────────────────────────

interface RecordSheetProps {
  open: boolean;
  onClose: () => void;
  plan: MonthlyPlan;
}

export default function RecordSheet({ open, onClose, plan }: RecordSheetProps) {
  const es = startES(plan);
  const actualSaving = plan.actual_saving_paise;
  const hasPending = plan.pending_changes.length > 0;

  return (
    <Sheet open={open} onClose={onClose} title={`${mLabel(plan.month_key)} Record`}>
      <div className="px-4 pb-8 flex flex-col gap-5">
        {/* Summary card */}
        <div className="bg-[var(--page)] rounded-2xl px-4 py-1">
          <div className="flex items-center justify-between py-2.5 border-b border-[var(--line)]">
            <span className="text-[13px] text-[var(--mute)]">Money in hand</span>
            <span className="text-[14px] font-semibold num text-[var(--ink)]">
              {fmt(plan.income_paise)}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 border-b border-[var(--line)]">
            <span className="text-[13px] text-[var(--mute)]">Total estimated</span>
            <span className="text-[14px] font-semibold num text-[var(--ink)]">
              {fmt(plan.total_budget_paise)}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 border-b border-[var(--line)]">
            <span className="text-[13px] text-[var(--mute)]">Total actual</span>
            <span className="text-[14px] font-semibold num text-[var(--ink)]">
              {fmt(plan.total_spent_paise)}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5 border-b border-[var(--line)]">
            <span className="text-[13px] text-[var(--mute)]">Saving at start</span>
            <span
              className={`text-[14px] font-semibold num ${
                es >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]'
              }`}
            >
              {fmt(es)}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[13px] text-[var(--mute)]">Actual saving</span>
            {actualSaving !== null ? (
              <span
                className={`text-[14px] font-semibold num ${
                  actualSaving >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]'
                }`}
              >
                {fmt(actualSaving)}
              </span>
            ) : (
              <span className="text-[13px] text-[var(--mute)]">Pending close</span>
            )}
          </div>
        </div>

        {/* Pending changes warning */}
        {hasPending && (
          <div className="bg-[var(--amtint)] border border-[var(--amber)] rounded-xl px-4 py-3 text-[13px] text-[var(--ink)] leading-snug">
            {plan.pending_changes.length} pending change
            {plan.pending_changes.length !== 1 ? 's' : ''} from backdated entries that
            may affect the final saving. Approve them from the Plan screen.
          </div>
        )}

        {/* Item table */}
        <div>
          <h3 className="text-[13px] font-semibold text-[var(--mute)] uppercase tracking-wide mb-3">
            Item breakdown
          </h3>
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden px-4">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--line)]">
                  <th className="py-2.5 pr-2 text-left text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
                    Item
                  </th>
                  <th className="py-2.5 px-2 text-right text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
                    Est.
                  </th>
                  <th className="py-2.5 px-2 text-right text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
                    Actual
                  </th>
                  <th className="py-2.5 pl-2 text-right text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
                    Next mo.
                  </th>
                </tr>
              </thead>
              <tbody>
                {plan.items.map((item) => {
                  const exceeded = !!plan.exceeded.find((e) => e.item_id === item.id);
                  // Suggestion: average of estimate and actual, rounded to nearest 100
                  const suggestion = Math.round(
                    ((item.budget_paise + item.spent_paise) / 2 / 100) * 100,
                  );
                  return (
                    <TableRow
                      key={item.id}
                      name={item.name}
                      estimate={item.budget_paise}
                      actual={item.spent_paise}
                      suggestion={suggestion}
                      exceeded={exceeded}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Exceeded section */}
        {plan.exceeded.length > 0 && (
          <div>
            <h3 className="text-[13px] font-semibold text-[var(--neg)] uppercase tracking-wide mb-3">
              Exceeded items
            </h3>
            <div className="flex flex-col gap-2">
              {plan.exceeded.map((e) => (
                <div
                  key={e.item_id}
                  className="bg-[#FDECEA] border border-[var(--neg)]/20 rounded-xl px-4 py-3 flex items-center justify-between"
                >
                  <span className="text-[13px] font-medium text-[var(--ink)]">
                    {e.item_name}
                  </span>
                  <div className="text-right">
                    <p className="text-[13px] font-semibold text-[var(--neg)] num">
                      +{fmt(e.over_paise)} over
                    </p>
                    <p className="text-[11px] text-[var(--mute)] num">
                      {fmt(e.spent_paise)} / {fmt(e.budget_paise)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
