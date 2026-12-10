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

function amountClass(tx: Transaction): string {
  if (tx.type === 'income') return 'amt income';
  if (tx.type === 'expense') return 'amt expense';
  return 'amt transfer';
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
  // HIS-79: the note is the title; tags show here (the category moves here when a note is the title)
  if (tx.note && tx.category_name) parts.push(tx.category_name);
  if (tx.tags?.length) parts.push(tx.tags.map((t) => `#${t}`).join(' '));
  return parts.join(' · ');
}

function TxAvatar({ tx }: { tx: Transaction }) {
  const icon = tx.category_icon || (tx.type === 'transfer' ? '⇄' : tx.type === 'income' ? '💼' : '•');
  return <span className="av">{icon}</span>;
}

export default function TransactionRow({ tx }: TransactionRowProps) {
  const { setSheet } = useUIStore();
  const title = getTitle(tx);
  const subtitle = getSubtitle(tx);
  const sign = getSign(tx);

  return (
    <button
      onClick={() => setSheet({ type: 'edit-transaction', data: { txId: tx.id } })}
      className="row"
    >
      <TxAvatar tx={tx} />

      <span className="mid">
        <b>
          {title}
          {tx.has_photo && <span aria-label="Has a bill photo" title="Bill photo"> 📎</span>}
          {(tx.is_hidden || tx.item_hidden) && <span className="hid">Hidden</span>}
        </b>
        {subtitle && <small>{subtitle}</small>}
      </span>

      <span className={amountClass(tx)}>
        {sign}{fmt(tx.amount_paise)}
      </span>
    </button>
  );
}
