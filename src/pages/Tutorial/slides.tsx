import type { ReactNode } from 'react';

/**
 * Visual tutorial: every feature of the app, in the order a new user meets them.
 * Each slide pairs a small picture of the real screen with the rule behind it. Example
 * figures follow the engine (app/services/calc.py). Keep SLIDE_IDS in slideFor.ts in step.
 */
export interface Slide { id: string; title: string; body: string[]; visual: ReactNode }

const Kv = ({ k, v, cls }: { k: string; v: string; cls?: string }) => (
  <div className="kv"><span>{k}</span><b className={cls}>{v}</b></div>
);
const Mock = ({ children, label }: { children: ReactNode; label: string }) => (
  <div className="card tut-mock" role="img" aria-label={label}>{children}</div>
);
const Arrow = () => <div className="tut-arrow" aria-hidden="true">↓</div>;
const Btn = ({ children, ghost }: { children: ReactNode; ghost?: boolean }) => (
  <span className={'tut-btn' + (ghost ? ' ghost' : '')}>{children}</span>
);

export const SLIDES: Slide[] = [
  {
    id: 'welcome', title: 'Welcome to Hisabdoot',
    body: [
      'Plan the month first, then spend. Hisabdoot tells you how much you will save and warns you early when something is going over.',
      'This tour shows every part of the app. Open it again any time from the ? button at the top of any screen.',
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
    id: 'accounts', title: '1. Your accounts',
    body: [
      'More → Accounts: add each place you keep money (cash, bank, UPI, card, wallet) with its opening balance. Every entry changes its account\'s balance.',
      'A transfer (⇄) moves money between your own accounts; it is not income or expense.',
      'The accounts\' total on the 1st becomes your money in hand when you make the month\'s plan.',
    ],
    visual: (
      <Mock label="Accounts with balances and money in hand">
        <Kv k="💵 Cash" v="₹5,000" />
        <Kv k="🏦 SBI Savings" v="₹22,000" />
        <Kv k="📱 UPI wallet" v="₹3,000" />
        <div className="tut-line" />
        <Kv k="Money in hand · Dec plan" v="₹30,000" />
      </Mock>
    ),
  },
  {
    id: 'plan', title: '2. Make the month\'s plan',
    body: [
      'Plan → create this month\'s plan: money in hand, then the list of what you expect to spend. Each line is an estimate item. Next month you can copy last month\'s list.',
      'Estimated saving = Money in hand − Total estimate.',
    ],
    visual: (
      <Mock label="Money in hand 30,000 rupees minus total estimate 18,000 gives saving 12,000">
        <Kv k="Money in hand" v="₹30,000" />
        <Kv k="Rent" v="− ₹10,000" />
        <Kv k="Food (daily)" v="− ₹6,000" />
        <Kv k="Travel (daily)" v="− ₹2,000" />
        <div className="tut-line" />
        <Kv k="Total estimate" v="₹18,000" />
        <Kv k="Estimated saving" v="₹12,000" cls="pos" />
      </Mock>
    ),
  },
  {
    id: 'kinds', title: '3. Three kinds of items',
    body: [
      'Daily: spent a little every day (food, travel). Each day gets a limit.',
      'Fixed: one known payment with a due day (rent, EMI). Occasional: may or may not happen (repairs, gifts).',
      'An item can be hidden: it and its expenses are then left out of every figure.',
    ],
    visual: (
      <Mock label="Daily, fixed and occasional items">
        <Kv k="🍛 Food · Daily" v="₹200 today" />
        <Kv k="🏠 Rent · Fixed" v="due 5th" />
        <Kv k="🎁 Gifts · Occasional" v="if needed" />
      </Mock>
    ),
  },
  {
    id: 'home', title: '4. Home at a glance',
    body: [
      'The green bar at the top always shows this month\'s estimated saving; a chip shows saving changes waiting for you.',
      'Home shows how much is safe to spend today, the forecast saving, every item\'s status, quick add buttons and today\'s entries. Tap an item for its details.',
      'Top buttons: ? help and tutorial · 🔒 show hidden entries · 🔔 alerts.',
    ],
    visual: (
      <Mock label="Home screen">
        <div className="tut-es">
          <span><small>Estimated saving · Dec</small><b>₹12,000</b></span>
          <span className="chipb ok">Up to date</span>
        </div>
        <Kv k="Safe to spend today" v="₹280" cls="pos" />
        <Kv k="Forecast saving" v="₹11,600" />
        <div className="tut-pills2"><span className="pill s-Safe">2 Safe</span><span className="pill s-Watch">1 Watch</span></div>
        <div className="tut-row"><Btn>+ Add expense</Btn><Btn ghost>+ Add income</Btn><Btn ghost>⇄ Transfer</Btn></div>
      </Mock>
    ),
  },
  {
    id: 'entry', title: '5. Add every entry',
    body: [
      'Enter the amount (sums work: 120+80), pick the account and the estimate item ("Unplanned" if it has none), and Save. Change the date or time for an earlier entry.',
      'Add a note, tags and a bill photo if you like. Tick "One-off" for an unusual payment on a daily item, or "Hidden entry" to keep it private.',
      'Before you save, the preview shows exactly what the entry will change.',
    ],
    visual: (
      <Mock label="Entry form with preview">
        <div className="tut-amt">₹300</div>
        <Kv k="Item · Account" v="🍛 Food · UPI" />
        <Kv k="Note · Tags · Photo" v="Lunch · #office · 📎" />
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
    id: 'entries', title: '6. Find and change entries',
    body: [
      'Entries lists everything for the chosen period, with each day\'s In and Out. Search by text, or filter by type, category, account, estimate, tag, dates and amount.',
      'On Plan, tap an item and then See all to list every entry of that estimate.',
      'Tap an entry to edit it, Duplicate it for today, or Delete it. Right after deleting, Undo brings it back.',
    ],
    visual: (
      <Mock label="Entries list with filters">
        <div className="tut-row"><Btn ghost>Expense</Btn><Btn ghost>Estimate: Food</Btn><Btn ghost>Filters</Btn></div>
        <Kv k="Today" v="In ₹40,000 · Out ₹480" />
        <Kv k="🍛 Lunch 📎 · UPI · #office" v="−₹300" />
        <Kv k="🚕 Cab · Cash" v="−₹180" />
        <Kv k="💼 Salary · SBI" v="+₹40,000" cls="pos" />
      </Mock>
    ),
  },
  {
    id: 'limit', title: '7. Today\'s limit',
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
    id: 'status', title: '8. Item status and alerts',
    body: [
      'Each item shows how it is doing; tap ⓘ next to the status to see why.',
      'When an item moves up a level, an alert appears under the 🔔 bell at the top.',
    ],
    visual: (
      <Mock label="Status levels">
        <div className="tut-pills">
          <span className="pill s-Safe">Safe</span><small>below 75%, on pace</small>
          <span className="pill s-Overspend-Risk">Overspend Risk</span><small>below 75%, pace too fast</small>
          <span className="pill s-Watch">Watch</span><small>75% or more spent</small>
          <span className="pill s-Critical">Critical</span><small>90% or more spent</small>
          <span className="pill s-Exceeded">Exceeded</span><small>more than the estimate</small>
          <span className="pill s-Completed">Completed</span><small>marked done</small>
        </div>
      </Mock>
    ),
  },
  {
    id: 'saving', title: '9. Saving changes and forecast',
    body: [
      'Overspending, income, an expense with no item, or changing an estimate moves your saving. Each change waits in Saving approvals (tap the top bar) until you approve it.',
      'Income linked to an item (a refund, for example) lowers that item\'s spending instead of being added in full.',
      'Forecast saving shows where you are heading by month end at your current pace.',
    ],
    visual: (
      <Mock label="Top bar with pending saving change">
        <div className="tut-es">
          <span><small>Estimated saving</small><b>₹12,000</b></span>
          <span className="chipb pend"><small>1 pending</small><b>−₹500</b></span>
        </div>
        <Kv k="Food spent ₹6,500 of ₹6,000" v="−₹500" cls="neg" />
        <Btn>Approve</Btn>
        <Kv k="Forecast at month end" v="₹11,200" />
      </Mock>
    ),
  },
  {
    id: 'close', title: '10. Finish items and close the month',
    body: [
      'On Plan, tap "Mark paid" or "Mark complete" when an item is finished; anything not spent goes to your saving. "Reopen" undoes it.',
      'After the month ends, Plan shows a card "Nov 2026 is not closed". Tap Close Nov 2026: mark any open items complete in that sheet and approve pending changes, then close. There is no deadline (close December on 3 January if you like). Closing cannot be undone.',
      'Closing saves the month\'s record. Entries are not locked: a later entry for that month waits for approval, then updates the record. Not closing blocks nothing, and next month starts the same either way: its money in hand is your accounts\' total at the end of the last month.',
      'Plan keeps the month records and every item that went over (Exceeded records).',
    ],
    visual: (
      <Mock label="Plan item actions and close month">
        <Kv k="⚡ Electricity ₹1,700 of ₹2,000" v="+₹300 saved" cls="pos" />
        <div className="tut-row"><Btn>Mark paid</Btn><Btn ghost>Edit</Btn></div>
        <div className="tut-line" />
        <Kv k="Nov 2026 is not closed" v="" />
        <Btn ghost>Close Nov 2026</Btn>
      </Mock>
    ),
  },
  {
    id: 'days', title: '11. Confirm each day',
    body: [
      'At day end, alarms (10 to 30, your tone) ring until you confirm the day: all entries added, or no transactions. Set them in More → Day-end alarms.',
      'Or tap "Done for today" above the bottom menu when today\'s entries are complete: today\'s alarms stop and it shows ✓ until tomorrow.',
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
    id: 'hidden', title: '12. Private (hidden) entries',
    body: [
      'While hidden, entries and items are not counted anywhere. Their notes and photos are encrypted on your phone.',
      'Tap 🔒 at the top, unlock, then tick which hidden items and entries to show (or Show all). Those show for 1 minute and every figure counts them; the rest stay hidden. Tap 🔒 again to hide them. This never locks the app.',
    ],
    visual: (
      <Mock label="Choosing which hidden things to show">
        <div className="tut-row"><span className="tut-lock">🔓 45s</span></div>
        <Kv k="☑ 🎁 Personal gift" v="₹2,000" />
        <Kv k="☐ 💊 Medicine" v="₹800" />
        <div className="tut-row"><Btn>Show selected (1)</Btn><Btn ghost>Show all</Btn></div>
      </Mock>
    ),
  },
  {
    id: 'security', title: '13. Lock and recovery',
    body: [
      'More → Security and privacy: unlock with your app password, a pattern or your fingerprint, and turn on "Lock the whole app" if you want it to ask every time it opens.',
      'Keep your recovery key safe: with "Forgot password?" it lets you set a new password. Without it, hidden notes cannot be read by anyone.',
    ],
    visual: (
      <Mock label="Security settings">
        <Kv k="Unlock methods" v="Password · Pattern · Fingerprint" />
        <Kv k="Lock the whole app" v="On" />
        <Kv k="Recovery key" v="Saved ✓" />
      </Mock>
    ),
  },
  {
    id: 'reports', title: '14. Reports',
    body: [
      'Pick a day, week, month, financial year or custom period. See income (money in hand + income entries), expense, balance and savings rate, then graphs by category, account, day and month.',
      'Tap any bar, slice or calendar day to see its entries. Filter by category, account, tag or estimate. Estimate share shows spending per estimate item. The calendar, all spends (10 to a page), last year\'s comparison and unusual spending are at the bottom; the shared file has them too.',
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
    id: 'share', title: '15. Share on WhatsApp',
    body: [
      'Share on WhatsApp sends the report as one file straight to a chat: pick a saved contact, a phone contact or type a number. A number not on WhatsApp opens WhatsApp\'s own chat list.',
      'Report options choose the pages and can leave out amounts or notes; preview the file (full screen too) first. More → Contacts keeps who you shared with and when.',
    ],
    visual: (
      <Mock label="WhatsApp share sheet">
        <Kv k="To" v="Ma · +91 98765 43210" />
        <Kv k="Pages" v="Summary · Expenses · Trends" />
        <Kv k="Leave notes out" v="On" />
        <Btn>Share on WhatsApp</Btn>
      </Mock>
    ),
  },
  {
    id: 'categories', title: '16. Categories',
    body: [
      'More → Categories: income and expense categories with icons, and subcategories under them (Food → Groceries, Eating out). Reports group by them.',
      'A category in use cannot be deleted; rename it instead.',
    ],
    visual: (
      <Mock label="Categories and subcategories">
        <Kv k="🍛 Food" v="Groceries · Eating out" />
        <Kv k="🚕 Travel" v="Cab · Train" />
        <Kv k="💼 Salary" v="Income" />
      </Mock>
    ),
  },
  {
    id: 'backup', title: '17. Backup, restore and look',
    body: [
      'Once you unlock, the app backs up your data daily, encrypted, to your Google Drive. More → Backup and restore also saves a backup file, or restores one (this replaces your data).',
      'More → Appearance: light, dark, or follow the phone. When you are offline the app shows the last figures it had.',
    ],
    visual: (
      <Mock label="Backup and appearance">
        <Kv k="Google Drive backup" v="Today ✓" />
        <Kv k="Encrypted backup file" v="Save · Restore" />
        <Kv k="Theme" v="Follow phone" />
      </Mock>
    ),
  },
  {
    id: 'plans', title: '18. Free month and plans',
    body: [
      'Your first month is free. After that, pick a plan: ₹99 a month, ₹249 for 3 months, ₹449 for 6 months or ₹799 a year, paid and renewed through Google Play.',
      'Open More → Subscription (or the free plan chip at the top) any time. When the free month or a plan ends, only this screen opens until you subscribe; your data stays safe.',
    ],
    visual: (
      <Mock label="Subscription plans">
        <Kv k="⭐ Free plan" v="12 days left" />
        <Kv k="Monthly" v="₹99" />
        <Kv k="Yearly · ₹66.58 a month" v="₹799" cls="pos" />
        <Btn>Buy</Btn>
      </Mock>
    ),
  },
  {
    id: 'help', title: 'You\'re ready',
    body: [
      'Start with More → Accounts, then Plan. Add entries as they happen and confirm each day.',
      'Stuck on a figure? Tap ? at the top of any screen: "Help and FAQ" explains every calculation, and "Tutorial" opens this tour on the page about that screen.',
    ],
    visual: (
      <div className="tut-steps" role="img" aria-label="Help button">
        <div><span className="tut-q">?</span><b>Help and FAQ</b><small>every question answered</small></div>
        <div><span>▶</span><b>Tutorial</b><small>replay any time</small></div>
      </div>
    ),
  },
];
