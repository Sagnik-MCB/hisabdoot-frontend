import { useState } from 'react';
import Sheet from '../../components/ui/Sheet';
import Button from '../../components/ui/Button';
import { categories } from '../../lib/api';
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

export default function CategoryFormSheet({
  open,
  onClose,
  category,
  subcategory,
  parentCategory,
  mode,
}: CategoryFormSheetProps) {
  const qc = useQueryClient();
  const { showToast } = useUIStore();
  const [name, setName] = useState(
    mode === 'subcategory' ? (subcategory?.name ?? '') : (category?.name ?? '')
  );
  const [kind, setKind] = useState<'expense' | 'income'>(
    (category?.type as 'expense' | 'income') ?? 'expense'
  );
  const [icon, setIcon] = useState(
    mode === 'subcategory' ? (subcategory?.icon ?? '🏷️') : (category?.icon ?? '🏷️')
  );
  const [customEmoji, setCustomEmoji] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const isEdit = mode === 'category' ? !!category : !!subcategory;

  async function handleSave() {
    setError('');
    const finalIcon = customEmoji.trim() || icon;
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }
    setSaving(true);
    try {
      if (mode === 'subcategory' && parentCategory) {
        if (isEdit && subcategory) {
          await categories.updateSub(parentCategory.id, subcategory.id, {
            name: name.trim(),
            icon: finalIcon,
          });
        } else {
          await categories.createSub(parentCategory.id, {
            name: name.trim(),
            icon: finalIcon,
          });
        }
      } else {
        if (isEdit && category) {
          await categories.update(category.id, {
            name: name.trim(),
            icon: finalIcon,
          });
        } else {
          await categories.create({
            name: name.trim(),
            type: kind,
            icon: finalIcon,
            color: '#086B55',
          });
        }
      }
      showToast(isEdit ? 'Saved.' : 'Created.');
      qc.invalidateQueries({ queryKey: ['categories'] });
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!isEdit) return;
    if (!confirm('Delete this? This cannot be undone.')) return;
    setDeleting(true);
    try {
      if (mode === 'subcategory' && parentCategory && subcategory) {
        await categories.deleteSub(parentCategory.id, subcategory.id);
      } else if (category) {
        await categories.delete(category.id);
      }
      showToast('Deleted.');
      qc.invalidateQueries({ queryKey: ['categories'] });
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to delete.');
    } finally {
      setDeleting(false);
    }
  }

  const title =
    mode === 'subcategory'
      ? isEdit
        ? 'Edit subcategory'
        : 'New subcategory'
      : isEdit
      ? 'Edit category'
      : 'New category';

  return (
    <Sheet open={open} onClose={onClose} title={title} noPad>
      {mode === 'category' && !isEdit && (
        <div className="seg" style={{ margin: '12px 16px 0' }}>
          {(['expense', 'income'] as const).map((k) => (
            <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)} style={{ textTransform: 'capitalize' }}>{k}</button>
          ))}
        </div>
      )}
      <label className="f" htmlFor="cfn">Name<input id="cfn" type="text" value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder={mode === 'subcategory' ? 'e.g. Lunch' : 'e.g. Food & Dining'} /></label>
      <p style={{ padding: '0 16px 4px', fontSize: 12, color: 'var(--mute)', fontWeight: 600 }}>Icon</p>
      <div className="icons" style={{ display: 'grid', gridTemplateColumns: 'repeat(10,1fr)', gap: 4, padding: '0 16px 8px' }}>
        {EMOJI_OPTIONS.map((e) => (
          <button key={e} onClick={() => { setIcon(e); setCustomEmoji(''); }} style={{ fontSize: 18, padding: 4, borderRadius: 8, border: 'none', background: icon === e && !customEmoji ? 'var(--tint)' : 'transparent', cursor: 'pointer' }}>{e}</button>
        ))}
      </div>
      <label className="f" htmlFor="cfe">Or type any emoji<input id="cfe" type="text" value={customEmoji} onChange={(e) => setCustomEmoji(e.target.value)} placeholder="Paste emoji…" maxLength={2} /></label>
      {error && <p className="err" style={{ padding: '0 16px' }}>{error}</p>}
      <div className="acts" style={{ padding: '8px 16px 32px' }}>
        {isEdit && <button className="btn danger ghost" onClick={handleDelete} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete'}</button>}
        <button className="btn" onClick={handleSave} disabled={saving} style={{ flex: 1 }}>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}</button>
      </div>
    </Sheet>
  );
}
