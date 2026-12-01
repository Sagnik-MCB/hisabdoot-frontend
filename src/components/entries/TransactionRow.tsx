import clsx from 'clsx';
import { fmt } from '../../lib/format';
import { useUIStore } from '../../store';
import type { Transaction } from '../../types';

interface TransactionRowProps {
  tx: Transaction;
}

function getSign(tx: Transaction): string {
  if (tx.type === 'income') return '+';
  if (tx.type === 'transfer') return '';
  return '−';
}

function amountColor(tx: Transaction): string {
  if (tx.type === 'income') return 'text-[var(--pos)]';
  if (tx.type === 'expense') return 'text-[var(--neg)]';
  return 'text-[var(--mute)]';
}

function getTitle(tx: Transaction): string {
  if (tx.note) return tx.note;
  if (tx.subcategory_name) return tx.subcategory_name;
  if (tx.category_name) return tx.category_name;
  if (tx.type === 'transfer') return `Transfer`;
  return tx.type === 'income' ? 'Income' : 'Expense';
}

function getSubtitle(tx: Transaction): string {
  const parts: string[] = [];
  if (tx.account_name) parts.push(tx.account_name);
  if (tx.type === 'transfer' && tx.to_account_name) {
    return `${tx.account_name} → ${tx.to_account_name}`;
  }
  if (tx.contact_name) parts.push(tx.contact_name);
  return parts.join(' · ');
}

function IconCircle({ tx }: { tx: Transaction }) {
  const icon = tx.category_icon;
  if (icon) {
    return (
      <div className="w-10 h-10 rounded-full bg-[var(--page)] flex items-center justify-center flex-shrink-0 text-[18px]">
        {icon}
      </div>
    );
  }

  // Fallback icon based on type
  if (tx.type === 'income') {
    return (
      <div className="w-10 h-10 rounded-full bg-[var(--tint)] flex items-center justify-center flex-shrink-0">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
          <path d="M9 14V4M4 9l5-5 5 5" stroke="var(--pos)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    );
  }

  if (tx.type === 'transfer') {
    return (
      <div className="w-10 h-10 rounded-full bg-[var(--page)] flex items-center justify-center flex-shrink-0">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
          <path d="M3 6h12M11 3l4 3-4 3M15 12H3M7 9l-4 3 4 3" stroke="var(--mute)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    );
  }

  return (
    <div className="w-10 h-10 rounded-full bg-[#FDECEA] flex items-center justify-center flex-shrink-0">
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path d="M9 4V14M4 9h10" stroke="var(--neg)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export default function TransactionRow({ tx }: TransactionRowProps) {
  const { setSheet } = useUIStore();
  const title = getTitle(tx);
  const subtitle = getSubtitle(tx);
  const sign = getSign(tx);
  const color = amountColor(tx);

  return (
    <button
      onClick={() => setSheet({ type: 'edit-transaction', data: { txId: tx.id } })}
      className="w-full flex items-center gap-3 px-4 py-3 bg-[var(--card)] active:bg-[var(--page)] transition-colors text-left"
    >
      {/* Icon circle */}
      <IconCircle tx={tx} />

      {/* Text */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[14px] font-medium text-[var(--ink)] truncate leading-snug">
            {title}
          </span>
          {tx.is_hidden && (
            <span className="flex-shrink-0 text-[10px] font-semibold bg-[var(--line)] text-[var(--mute)] rounded px-1.5 py-0.5">
              Hidden
            </span>
          )}
        </div>
        {subtitle && (
          <p className="text-[12px] text-[var(--mute)] truncate leading-snug mt-0.5">
            {subtitle}
          </p>
        )}
      </div>

      {/* Amount */}
      <div className={clsx('flex-shrink-0 text-right num', color)}>
        <span className="text-[14px] font-semibold">
          {sign}{fmt(tx.amount_paise)}
        </span>
      </div>
    </button>
  );
}
