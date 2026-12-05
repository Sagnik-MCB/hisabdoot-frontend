import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { categories } from '../../lib/api';
import { useUIStore } from '../../store';
import type { Category, Subcategory } from '../../types';
import CategoryFormSheet from './CategoryFormSheet';

export default function CategoriesScreen() {
  const { setSub } = useUIStore();
  const [catForm, setCatForm] = useState<{
    open: boolean;
    category?: Category;
    subcategory?: Subcategory;
    parentCategory?: Category;
    mode: 'category' | 'subcategory';
  }>({ open: false, mode: 'category' });
  // new key per open: the form starts from the tapped item, never from the last one (stale state)
  const [formSeq, setFormSeq] = useState(0);
  const openForm = (f: Omit<typeof catForm, 'open'>) => { setFormSeq((n) => n + 1); setCatForm({ ...f, open: true }); };

  const { data: cats = [], isLoading } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () => categories.list(),
  });

  const expenseCategories = cats.filter((c) => c.type === 'expense');
  const incomeCategories = cats.filter((c) => c.type === 'income');

  function openNewCategory() {
    openForm({ mode: 'category' });
  }

  function openEditCategory(cat: Category) {
    openForm({ mode: 'category', category: cat });
  }

  function openNewSub(cat: Category) {
    openForm({ mode: 'subcategory', parentCategory: cat });
  }

  function openEditSub(cat: Category, sub: Subcategory) {
    openForm({ mode: 'subcategory', parentCategory: cat, subcategory: sub });
  }

  function CategorySection({ title, items }: { title: string; items: Category[] }) {
    return (
      <>
        <div className="sh"><h3>{title}</h3></div>
        <div className="list gap">
          {items.map((cat) => (
            <div className="card" key={cat.id}>
              <div className="sh">
                <b>{cat.icon} {cat.name}
                  {(cat.txn_count ?? 0) > 0 && <small className="muted" style={{ fontWeight: 500 }}> · {cat.txn_count} {cat.txn_count === 1 ? 'entry' : 'entries'}</small>}
                </b>
                <span>
                  <button className="btn sm ghost" onClick={() => openEditCategory(cat)}>Edit</button>
                </span>
              </div>
              <div className="chips">
                {cat.subcategories?.map((sub) => (
                  <button className="chip" key={sub.id} onClick={() => openEditSub(cat, sub)}>
                    {sub.icon} {sub.name}
                  </button>
                ))}
                <button className="chip add" onClick={() => openNewSub(cat)}>+ Subcategory</button>
              </div>
            </div>
          ))}
          {items.length === 0 && <p className="muted" style={{ padding: '8px 0' }}>No categories yet.</p>}
        </div>
      </>
    );
  }

  return (
    <>
      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '14px 16px 28px' }}>
        {/* Header */}
        <div className="shead">
          <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
          <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Categories</h2>
          <button className="btn sm" onClick={openNewCategory}>+ Category</button>
        </div>

        {isLoading && <p className="none">Loading…</p>}

        {!isLoading && (
          <>
            <p className="note">A category can be deleted only when it has no entries and no subcategories.</p>
            <CategorySection title="Expense" items={expenseCategories} />
            <CategorySection title="Income" items={incomeCategories} />
          </>
        )}
      </div>

      <CategoryFormSheet
        key={`${catForm.mode}-${catForm.subcategory?.id ?? catForm.category?.id ?? catForm.parentCategory?.id ?? 'new'}-${formSeq}`}
        open={catForm.open}
        onClose={() => setCatForm((p) => ({ ...p, open: false }))}
        category={catForm.category}
        subcategory={catForm.subcategory}
        parentCategory={catForm.parentCategory}
        mode={catForm.mode}
      />
    </>
  );
}
