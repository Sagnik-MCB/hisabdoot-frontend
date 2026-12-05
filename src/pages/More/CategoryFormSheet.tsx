import { useState } from 'react';
import Sheet from '../../components/ui/Sheet';
import { categories } from '../../lib/api';
import { entryErrorMessage } from '../../lib/entryErrors';
import { useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '../../store';
import type { Category, Subcategory } from '../../types';

interface CategoryFormSheetProps {
  open: boolean;
  onClose: () => void;
  category?: Category;
  subcategory?: Subcategory;
  parentCategory?: Category;
  mode: 'category' | 'subcategory';
}

const EMOJI_OPTIONS = [
  '🍔','🍕','🍜','🥗','🛒','🚗','🚌','✈️','🚂','🏠',
  '💡','📱','💊','🏥','👕','👟','💅','🎬','🎮','📚',
  '🏋️','⚽','🎵','🎸','🎁','💍','👶','🐶','🌱','🌍',
  '💰','💳','📊','🏦','🔒','⚙️','🛠️','🧹','🧴','🎓',
  '🏢','📝','🤝','🎯','💼','🍺','☕','🧘','🎃','🌟',
];

const NAME_MAX = 40;

/** Number of user-visible characters (an emoji with ZWJ / skin tone counts as one). */
function graphemes(s: string): number {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment: (s: string) => Iterable<unknown> } }).Segmenter;
  if (Seg) return Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(s)).length;
  return Array.from(s).length;
}

/** HIS-21: add, rename and change the icon of a category or subcategory; delete when empty. */
export default function CategoryFormSheet({ open, onClose, category, subcategory, parentCategory, mode }: CategoryFormSheetProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const isSub = mode === 'subcategory';
  const target = isSub ? subcategory : category;
  const isEdit = !!target;

  // Parent passes a fresh `key` per open, so these initial values never go stale.
  const [name, setName] = useState(target?.name ?? '');
  const [kind, setKind] = useState<'expense' | 'income'>((category?.type as 'expense' | 'income') ?? 'expense');
  const [icon, setIcon] = useState(target?.icon ?? '🏷️');
  const [customEmoji, setCustomEmoji] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  const custom = customEmoji.trim();
  const customBad = custom !== '' && (graphemes(custom) !== 1 || /^[\p{L}\p{N}\s]$/u.test(custom));

  // Why delete is not possible (decision: no entries and no subcategories)
  const blockReason = (() => {
    if (!isEdit) return null;
    if (!isSub && (category?.sub_count ?? category?.subcategories.length ?? 0) > 0) return 'Delete its subcategories first.';
    if (target?.in_use) {
      const n = target.txn_count ?? 0;
      return n > 0 ? `${n} ${n === 1 ? 'entry uses' : 'entries use'} it. Move or delete them first.` : 'It is in use. Move or delete its entries first.';
    }
    return null;
  })();

  const refresh = () => Promise.all([
    qc.invalidateQueries({ queryKey: ['categories'] }),
    qc.invalidateQueries({ queryKey: ['transactions'] }),
    qc.invalidateQueries({ queryKey: ['reports'] }),
  ]);

  async function handleSave() {
    setError('');
    const finalName = name.trim().replace(/\s+/g, ' ');
    if (!finalName) { setError('Name is required.'); return; }
    if (finalName.length > NAME_MAX) { setError(`Name is at most ${NAME_MAX} characters.`); return; }
    if (customBad) { setError('Type a single emoji for the icon.'); return; }
    const finalIcon = custom || icon;
    setBusy(true);
    try {
      if (isSub && parentCategory) {
        if (subcategory) await categories.updateSub(parentCategory.id, subcategory.id, { name: finalName, icon: finalIcon });
        else await categories.createSub(parentCategory.id, { name: finalName, icon: finalIcon });
      } else if (category) {
        await categories.update(category.id, { name: finalName, icon: finalIcon });
      } else {
        await categories.create({ name: finalName, type: kind, icon: finalIcon, color: '#086B55' });
      }
      showToast(isEdit ? 'Saved.' : 'Created.');
      await refresh();
      onClose();
    } catch (e: unknown) {
      setError(entryErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    setError('');
    try {
      if (isSub && parentCategory && subcategory) await categories.deleteSub(parentCategory.id, subcategory.id);
      else if (category) await categories.delete(category.id);
      showToast('Deleted.');
      await refresh();
      onClose();
    } catch (e: unknown) {
      setError(entryErrorMessage(e, 'Failed to delete.'));
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  }

  const title = isSub ? (isEdit ? 'Edit subcategory' : `New subcategory${parentCategory ? ` in ${parentCategory.name}` : ''}`)
    : isEdit ? 'Edit category' : 'New category';

  return (
    <Sheet open={open} onClose={onClose} title={title} noPad>
      {!isSub && !isEdit && (
        <div className="seg" style={{ margin: '12px 16px 0' }} role="group" aria-label="Type">
          {(['expense', 'income'] as const).map((k) => (
            <button key={k} type="button" className={kind === k ? 'on' : ''} aria-pressed={kind === k}
              onClick={() => setKind(k)} style={{ textTransform: 'capitalize' }}>{k}</button>
          ))}
        </div>
      )}
      <label className="f" htmlFor="cfn">Name
        <input id="cfn" type="text" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} autoFocus
          placeholder={isSub ? 'e.g. Lunch' : 'e.g. Food & Dining'} />
      </label>
      <p style={{ padding: '0 16px 4px', fontSize: 12, color: 'var(--mute)', fontWeight: 600 }}>Icon</p>
      <div className="icons" style={{ display: 'grid', gridTemplateColumns: 'repeat(10,1fr)', gap: 4, padding: '0 16px 8px' }}>
        {EMOJI_OPTIONS.map((e) => (
          <button key={e} type="button" aria-label={`Icon ${e}`} aria-pressed={icon === e && !custom}
            onClick={() => { setIcon(e); setCustomEmoji(''); }}
            style={{ fontSize: 18, padding: 4, borderRadius: 8, border: 'none', background: icon === e && !custom ? 'var(--tint)' : 'transparent', cursor: 'pointer' }}>{e}</button>
        ))}
      </div>
      <label className="f" htmlFor="cfe">Or type any emoji
        <input id="cfe" type="text" value={customEmoji} onChange={(e) => setCustomEmoji(e.target.value)} placeholder="Paste emoji…" maxLength={16} />
      </label>
      {customBad && <p className="err" style={{ padding: '0 16px' }}>Type a single emoji.</p>}
      {error && <p className="err" role="alert" style={{ padding: '0 16px' }}>{error}</p>}

      {confirmDelete ? (
        <div className="acts" style={{ padding: '8px 16px 32px', alignItems: 'center' }}>
          <span style={{ flex: 1, fontSize: 14 }}>Delete “{target?.name}”?</span>
          <button type="button" className="btn ghost" onClick={() => setConfirmDelete(false)} disabled={busy}>Cancel</button>
          <button type="button" className="btn danger" onClick={handleDelete} disabled={busy}>{busy ? 'Deleting…' : 'Delete'}</button>
        </div>
      ) : (
        <>
          {isEdit && blockReason && <p className="note" style={{ padding: '0 16px' }}>Can't delete: {blockReason}</p>}
          <div className="acts" style={{ padding: '8px 16px 32px' }}>
            {isEdit && (
              <button type="button" className="btn danger ghost" onClick={() => setConfirmDelete(true)} disabled={busy || !!blockReason}>Delete</button>
            )}
            <button type="button" className="btn" onClick={handleSave} disabled={busy} style={{ flex: 1 }}>
              {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
