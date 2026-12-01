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
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="px-4 py-4 flex flex-col gap-4 pb-8">
        {/* Kind (new category only) */}
        {mode === 'category' && !isEdit && (
          <div>
            <label className="block text-[12px] font-medium text-[var(--mute)] mb-2">
              Kind
            </label>
            <div className="flex gap-2">
              {(['expense', 'income'] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  className={`flex-1 py-2.5 rounded-xl border text-[13px] font-medium capitalize transition-colors ${
                    kind === k
                      ? 'border-[var(--brand)] bg-[var(--tint)] text-[var(--brand)]'
                      : 'border-[var(--line)] text-[var(--mute)]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Name */}
        <div>
          <label className="block text-[12px] font-medium text-[var(--mute)] mb-1">
            Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={mode === 'subcategory' ? 'e.g. Lunch' : 'e.g. Food & Dining'}
            autoFocus
          />
        </div>

        {/* Icon picker */}
        <div>
          <label className="block text-[12px] font-medium text-[var(--mute)] mb-2">
            Icon
          </label>
          <div className="grid grid-cols-10 gap-1 mb-3">
            {EMOJI_OPTIONS.map((e) => (
              <button
                key={e}
                onClick={() => { setIcon(e); setCustomEmoji(''); }}
                className={`w-8 h-8 rounded-lg flex items-center justify-center text-[18px] transition-colors ${
                  icon === e && !customEmoji
                    ? 'bg-[var(--brand)] shadow-sm'
                    : 'hover:bg-[var(--page)]'
                }`}
              >
                {e}
              </button>
            ))}
          </div>
          <div>
            <label className="block text-[11px] text-[var(--mute)] mb-1">
              Or type any emoji
            </label>
            <input
              type="text"
              value={customEmoji}
              onChange={(e) => setCustomEmoji(e.target.value)}
              placeholder="Paste any emoji…"
              maxLength={2}
            />
          </div>
        </div>

        {/* Current icon preview */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--tint)] flex items-center justify-center text-[24px]">
            {customEmoji.trim() || icon}
          </div>
          <div>
            <p className="text-[13px] text-[var(--ink)] font-medium">{name || 'Preview'}</p>
            {mode === 'category' && (
              <p className="text-[11px] text-[var(--mute)] capitalize">{kind}</p>
            )}
          </div>
        </div>

        {error && <p className="text-[13px] text-[var(--neg)]">{error}</p>}

        <div className="flex gap-2">
          {isEdit && (
            <Button
              variant="danger"
              onClick={handleDelete}
              disabled={deleting}
              className="flex-1"
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </Button>
          )}
          <Button wide={!isEdit} onClick={handleSave} disabled={saving} className={isEdit ? 'flex-1' : ''}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
