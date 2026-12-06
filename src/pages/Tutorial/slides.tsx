import type { ReactNode } from 'react';

/**
 * Sprint 9: visual tutorial. Each slide pairs a small picture of the real screen with the
 * rule behind it. Example figures follow the engine (app/services/calc.py).
 */
export interface Slide { id: string; title: string; body: string[]; visual: ReactNode }

const Kv = ({ k, v, cls }: { k: string; v: string; cls?: string }) => (
  <div className="kv"><span>{k}</span><b className={cls}>{v}</b></div>
);
const Mock = ({ children, label }: { children: ReactNode; label: string }) => (
  <div className="card tut-mock" role="img" aria-label={label}>{children}</div>
);
const Arrow = () => <div className="tut-arrow" aria-hidden="true">↓</div>;

export const SLIDES: Slide[] = [
  {
    id: 'welcome', title: 'Welcome to Hisabdoot',
    body: [
      'Plan the month first, then spend. Hisabdoot tells you how much you will save and warns you early when something is going over.',
      'This short tour shows how it works. You can open it again any time from the ? button at the top.',
    ],
    visual: (
      <div className="tut-steps" role="img" aria-label="Plan, record, save">
        <div><span>🗓️</span><b>Plan</b><small>money in hand and estimates</small></div>
        <div><span>🧾</span><b>Record</b><small>every expense and income</small></div>
        <div><span>💰</span><b>Save</b><small>see your saving all month</small></div>
      </div>
    ),
  },
  {
    id: 'plan', title: '1. Make the month\'s plan',
    body: [
      'In Plan, enter the money you hold now (all accounts) and list what you expect to spend: each line is an estimate item.',
      'Estimated saving = Money in hand − all estimates.',
    ],
    visual: (
      <Mock label="Money in hand 30,000 rupees minus estimates 18,000 gives saving 12,000">
        <Kv k="Money in hand" v="₹30,000" />
        <Kv k="Rent" v="− ₹10,000" />
        <Kv k="Food (daily)" v="− ₹6,000" />
        <Kv k="Travel (daily)" v="− ₹2,000" />
        <div className="tut-line" />
        <Kv k="Estimated saving" v="₹12,000" cls="pos" />
      </Mock>
    ),
  },
  {
    id: 'kinds', title: '2. Three kinds of items',
    body: [
      'Daily items are spent a little every day: the app gives each day a limit.',
      'Fixed items are one known payment with a due date. Occasional items may or may not happen.',
      'Mark an item done when it is finished: any unspent amount goes to your saving.',
    ],
    visual: (
      <Mock label="Daily, fixed and occasional items">
        <Kv k="🍛 Food · Daily" v="limit ₹200 today" />
        <Kv k="🏠 Rent · Fixed" v="due 5th" />
        <Kv k="🎁 Gifts · Occasional" v="if needed" />
      </Mock>
    ),
  },
  {
    id: 'entry', title: '3. Add every entry',
    body: [
      'Tap + Add expense on Home, enter the amount, pick the account and the item, then Save.',
      'Before you save, the preview shows exactly what the entry will change. You can add a note, tags and a bill photo.',
    ],
    visual: (
      <Mock label="Entry form with preview">
        <div className="tut-amt">₹300</div>
        <Kv k="Item" v="🍛 Food" />
        <Kv k="Account" v="UPI" />
        <div className="tut-prev">
          <small>If you save this</small>
          <Kv k="Food left" v="₹4,000 → ₹3,700" />
          <Kv k="Today's limit" v="₹200 · over by ₹100" cls="neg" />
          <Kv k="Estimated saving" v="no change" />
        </div>
      </Mock>
    ),
  },
  {
    id: 'limit', title: '4. Today\'s limit',
    body: [
      'Today\'s limit = (estimate − spent before today) ÷ days left, today included.',
      'Spend less today and tomorrow\'s limit goes up; spend more and it goes down.',
    ],
    visual: (
      <Mock label="Food 6,000, spent 2,000 by the 11th, 20 days left, limit 200">
        <Kv k="Food estimate" v="₹6,000" />
        <Kv k="Spent before today (1st–10th)" v="₹2,000" />
        <Kv k="Days left (11th–30th)" v="20" />
        <Arrow />
        <Kv k="Today's limit" v="₹4,000 ÷ 20 = ₹200" cls="pos" />
      </Mock>
    ),
  },
  {
    id: 'status', title: '5. Item status',
    body: [
      'Each item shows how it is doing. You get an alert under the bell when an item moves up.',
      'Overspend risk means: under 75% spent, but at this pace it will end above the estimate.',
    ],
    visual: (
      <Mock label="Status levels">
        <div className="tut-pills">
          <span className="pill s-Safe">Safe</span><small>below 75%</small>
          <span className="pill s-Overspend-Risk">Overspend Risk</span><small>pace too fast</small>
          <span className="pill s-Watch">Watch</span><small>75% or more</small>
          <span className="pill s-Critical">Critical</span><small>90% or more</small>
          <span className="pill s-Exceeded">Exceeded</span><small>over 100%</small>
        </div>
      </Mock>
    ),
  },
  {
    id: 'saving', title: '6. Saving changes and forecast',
    body: [
      'Overspending, income, an expense with no item, or changing the plan moves your saving. Each change waits in the top bar for you to approve, so nothing changes without you seeing it.',
      'Forecast saving shows where you are heading by month end at your current pace.',
    ],
    visual: (
      <Mock label="Top bar with pending saving change">
        <div className="tut-es">
          <span><small>Estimated saving</small><b>₹12,000</b></span>
          <span className="chipb pend"><small>1 pending</small><b>−₹500</b></span>
        </div>
        <Kv k="Food spent ₹6,500 of ₹6,000" v="−₹500" cls="neg" />
        <Kv k="Forecast at month end" v="₹11,200" />
      </Mock>
    ),
  },
  {
    id: 'days', title: '7. Confirm each day',
    body: [
      'At day end alarms ring until you confirm the day: all entries added, or no transactions.',
      'An unconfirmed day stays pending, and the app warns that budgets and forecast may be off.',
    ],
    visual: (
      <Mock label="Pending days warning">
        <div className="banner warn" style={{ margin: 0 }}><span>2 days pending: budgets and forecast may be off.</span></div>
        <Kv k="Thu 4 Dec" v="Completed ✓" />
        <Kv k="Fri 5 Dec" v="No transactions ✓" />
      </Mock>
    ),
  },
  {
    id: 'hidden', title: '8. Private entries',
    body: [
      'Mark an entry or item hidden to keep it private. Hidden things are not counted in saving, balances or reports, and their notes and photos are encrypted on your phone.',
      'Tap the lock at the top to show them. They lock again after 1 minute. Keep your recovery key safe.',
    ],
    visual: (
      <Mock label="Hidden entry, unlocked with a lock button">
        <Kv k="🔒 Personal gift  Hidden" v="₹2,000" />
        <Kv k="Counted in saving" v="No" />
      </Mock>
    ),
  },
  {
    id: 'reports', title: '9. Reports',
    body: [
      'See where money went by category, account, day and month, a spending calendar, top spends, last year\'s comparison and unusual spending.',
      'Tap any bar or slice to see its entries. Filter by category, account or tag, and share the report on WhatsApp.',
    ],
    visual: (
      <Mock label="Report bars by category">
        {[['Rent', 100], ['Food', 62], ['Travel', 24]].map(([k, w]) => (
          <div className="tut-bar" key={k}><span>{k}</span><i style={{ width: `${w}%` }} /></div>
        ))}
        <small className="muted">Tap a bar → its entries</small>
      </Mock>
    ),
  },
  {
    id: 'help', title: 'You\'re ready',
    body: [
      'Your data is backed up daily, encrypted, to your Google Drive once you unlock.',
      'Stuck on a figure? Tap ? at the top of any screen: "Help and FAQ" explains every calculation, and "Tutorial" brings this tour back.',
    ],
    visual: (
      <div className="tut-steps" role="img" aria-label="Help button">
        <div><span className="tut-q">?</span><b>Help and FAQ</b><small>every question answered</small></div>
        <div><span>▶</span><b>Tutorial</b><small>replay any time</small></div>
      </div>
    ),
  },
];
