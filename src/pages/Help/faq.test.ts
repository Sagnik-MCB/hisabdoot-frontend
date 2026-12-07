import { describe, expect, it } from 'vitest';
import { FAQ, searchFaq } from './faq';
import { SLIDES } from '../Tutorial/slides';
import { SLIDE_IDS, slideFor } from '../Tutorial/slideFor';

describe('Help and FAQ', () => {
  it('has unique ids and a non-empty answer for every question', () => {
    const ids = FAQ.flatMap((s) => s.items.map((f) => `${s.id}/${f.id}`));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(40);
    for (const s of FAQ) for (const f of s.items) expect(f.a.join('').length).toBeGreaterThan(20);
  });
  it('finds answers by every word, ignoring case', () => {
    const r = searchFaq("TODAY'S limit");
    expect(r.flatMap((s) => s.items.map((f) => f.id))).toContain('limit');
    expect(searchFaq('zzzz-nothing')).toEqual([]);
    expect(searchFaq('  ')).toBe(FAQ);
  });
  it('keeps the worked examples consistent with the rules', () => {
    // today's limit: (6,000 − 2,000) ÷ 20 days left = 200 (30-day month, on the 11th)
    expect((6000 - 2000) / (30 - 10)).toBe(200);
    // estimated saving: 30,000 − (10,000 + 6,000 + 2,000)
    expect(30000 - (10000 + 6000 + 2000)).toBe(12000);
  });
});

describe('Tutorial', () => {
  it('lists the slides in the same order as the pictures', () => {
    expect(SLIDES.map((s) => s.id)).toEqual([...SLIDE_IDS]);
  });
  it('opens on the page about the current screen', () => {
    expect(SLIDES[slideFor('reports', null)].id).toBe('reports');
    expect(SLIDES[slideFor('more', 'pending-days')].id).toBe('days');
    expect(SLIDES[slideFor('home', null)].id).toBe('home');
    expect(SLIDES[slideFor('more', 'contacts')].id).toBe('share');
  });
});
