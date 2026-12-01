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

  const { data: cats = [], isLoading } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () => categories.list(),
  });

  const expenseCategories = cats.filter((c) => c.type === 'expense');
  const incomeCategories = cats.filter((c) => c.type === 'income');

  function openNewCategory() {
    setCatForm({ open: true, mode: 'category' });
  }

  function openEditCategory(cat: Category) {
    setCatForm({ open: true, mode: 'category', category: cat });
  }

  function openNewSub(cat: Category) {
    setCatForm({ open: true, mode: 'subcategory', parentCategory: cat });
  }

  function openEditSub(cat: Category, sub: Subcategory) {
    setCatForm({ open: true, mode: 'subcategory', parentCategory: cat, subcategory: sub });
  }

  function CategorySection({ title, items }: { title: string; items: Category[] }) {
    return (
      <div className="mb-4">
        <div className="px-4 py-2">
          <p className="text-[11px] font-semibold text-[var(--mute)] uppercase tracking-wide">
            {title}
          </p>
        </div>
        <div className="bg-[var(--card)] border-y border-[var(--line)] divide-y divide-[var(--line)]">
          {items.map((cat) => (
            <div key={cat.id} className="px-4 py-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-[20px]">{cat.icon}</span>
                  <span className="text-[14px] font-medium text-[var(--ink)]">{cat.name}</span>
                </div>
                <button
                  onClick={() => openEditCategory(cat)}
                  className="text-[12px] text-[var(--brand)] font-medium"
                >
                  Edit
                </button>
              </div>
              {/* Subcategory chips */}
              <div className="flex flex-wrap gap-1.5 pl-7">
                {cat.subcategories?.map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => openEditSub(cat, sub)}
                    className="flex items-center gap-1 bg-[var(--page)] border border-[var(--line)] text-[12px] text-[var(--ink)] rounded-full px-2.5 py-1"
                  >
                    <span>{sub.icon}</span>
                    <span>{sub.name}</span>
                  </button>
                ))}
                <button
                  onClick={() => openNewSub(cat)}
                  className="flex items-center gap-0.5 bg-transparent border border-dashed border-[var(--brand)] text-[12px] text-[var(--brand)] rounded-full px-2.5 py-1"
                >
                  + Sub
                </button>
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <div className="px-4 py-4 text-center text-[13px] text-[var(--mute)]">
              No categories yet.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSub(null)}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--page)] transition-colors text-[var(--mute)]"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M13 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <h1 className="text-[20px] font-bold text-[var(--ink)]">Categories</h1>
          </div>
          <button
            onClick={openNewCategory}
            className="text-[13px] font-semibold text-[var(--brand)] bg-[var(--tint)] px-3 py-1.5 rounded-lg"
          >
            + Category
          </button>
        </div>

        {isLoading && (
          <div className="flex justify-center py-8">
            <div className="w-5 h-5 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!isLoading && (
          <>
            <CategorySection title="Expense categories" items={expenseCategories} />
            <CategorySection title="Income categories" items={incomeCategories} />
          </>
        )}

        <div className="mx-4 mt-2 bg-[var(--amtint)] border border-[var(--amber)] rounded-xl px-4 py-3">
          <p className="text-[12px] text-[var(--ink)] leading-snug">
            Categories used in transactions cannot be deleted. Remove all linked transactions first.
          </p>
        </div>
      </div>

      <CategoryFormSheet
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
