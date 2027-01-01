/**
 * Help and FAQ (Sprint 9). Every money rule here matches the engine in the backend
 * (app/services/calc.py). Change both together.
 */
export interface Faq { id: string; q: string; a: string[] }
export interface FaqSection { id: string; title: string; icon: string; items: Faq[] }

export const FAQ: FaqSection[] = [
  {
    id: 'start', title: 'Getting started', icon: '🚀', items: [
      { id: 'what', q: 'What does Hisabdoot do?', a: [
        'It helps you plan each month before you spend. You enter the money you hold and a list of estimates (rent, food, travel...). Hisabdoot works out how much you should save, then tracks every entry against the plan and tells you early when something is going over.',
      ] },
      { id: 'first', q: 'What should I do first?', a: [
        '1. Add your accounts (More → Accounts) with their balances.',
        '2. Open Plan and create this month\'s plan: money in hand (your accounts\' total) and your estimate items.',
        '3. Add each expense or income as it happens with + Add expense / + Add income on Home.',
        '4. At day end, confirm the day when the alarm rings (or mark "no transactions").',
      ] },
      { id: 'noplan', q: 'Why can\'t I add an entry?', a: [
        'An entry can only be saved in a month that has a plan. Create the plan for that month first (Plan tab). The app then lets you add entries for any day of it.',
      ] },
      { id: 'tutorial', q: 'How do I see the tutorial again?', a: [
        'Tap the ? button at the top of any screen and choose "Tutorial". It opens on the part that explains the screen you are on. It is also in More → Tutorial.',
      ] },
      { id: 'offline', q: 'Does it work offline?', a: [
        'Your figures are kept on the server, so saving an entry needs the internet. When you open the app offline it still shows the last Home figures it had, and an offline bar appears at the top.',
      ] },
    ],
  },
  {
    id: 'plan', title: 'Monthly plan and estimates', icon: '🗓️', items: [
      { id: 'mih', q: 'What is "money in hand"?', a: [
        'The money you hold at the start of the month across all accounts (cash, bank, UPI, wallet...). It is set when you make the month\'s plan. The estimated saving, forecast and every figure that depends on it use it.',
      ] },
      { id: 'estimate', q: 'What is an estimate item?', a: [
        'One line of your plan, such as Rent ₹10,000 or Food ₹6,000. Each expense you add is linked to an item, so the app knows how much of that estimate is used.',
      ] },
      { id: 'kinds', q: 'Daily, fixed and occasional items: what is the difference?', a: [
        'Daily: spending spread over the month (food, travel). The app gives a limit for each day and a month-end forecast.',
        'Fixed: one known payment with a due date (rent, EMI, fees).',
        'Occasional: may or may not happen this month (repairs, gifts). It counts as its estimate until you mark it done.',
      ] },
      { id: 'done', q: 'What does "Mark as done" do?', a: [
        'It says the item will have no more spending this month. From then on the item counts only what you actually spent, so any amount left over goes to your saving (as a saving change to approve).',
        'Example: Electricity estimate ₹2,000, bill paid ₹1,700, marked done → saving goes up by ₹300.',
      ] },
      { id: 'edit', q: 'Can I change the plan in the middle of the month?', a: [
        'Yes. Edit an item\'s estimate, add a new item or remove one. Each change shows as a saving change waiting for approval, so you always see how the plan moved from where it started.',
      ] },
      { id: 'close', q: 'How do I close a month?', a: [
        'After the month ends, Plan shows a card such as "Nov 2026 is not closed". Tap Close Nov 2026. Every item must be complete (you can mark them complete in that sheet) and every pending saving change must be approved first. The running month cannot be closed: December can be closed from 1 January.',
      ] },
      { id: 'closeafter', q: 'What happens when I close a month?', a: [
        'The month\'s record is saved in Month records on Plan: money in hand at the start, total estimates against what was actually spent, and the estimated saving at the start and at close.',
        'After closing, the month\'s money in hand can no longer be changed and its items raise no alerts. Entries are not locked: you can still add or edit an entry for a day of that month. Its saving change then waits for approval, and once approved the record updates.',
        'A closed month cannot be opened again.',
      ] },
      { id: 'notclosed', q: 'What if I do not close a month?', a: [
        'Nothing is blocked. You can make next month\'s plan and add entries as usual. Plan keeps showing "Nov 2026 is not closed" until you close it, and the month has no saved record until then.',
      ] },
      { id: 'closelate', q: 'Can I close a month a few days late, for example December on 3 January?', a: [
        'Yes, there is no deadline. The record shows the day you closed it, but its figures come only from that month\'s entries, so closing on 1 or 3 January gives the same figures.',
        'An entry for 31 December added on 2 January, before closing, simply counts. Added after closing, it waits for approval first.',
      ] },
      { id: 'nextclose', q: 'Does closing a month change next month?', a: [
        'No. Next month starts the same way whether or not the last one was closed. Nothing is carried forward on its own: the new month\'s money in hand is the total of your accounts at the end of the last day of the previous month, so what you saved is already in it.',
        'Each month needs its own plan, and an entry can only be saved in a month that has a plan. Make the new month\'s plan on its 1st to record that day\'s entries.',
      ] },
      { id: 'next', q: 'Do I need a new plan every month?', a: [
        'Yes, one plan per month. When you create the next plan, tap Copy (last month) to copy last month\'s list and just change the amounts, or Use suggestions.',
      ] },
    ],
  },
  {
    id: 'saving', title: 'Estimated saving and forecast', icon: '💰', items: [
      { id: 'es', q: 'How is the estimated saving worked out?', a: [
        'At the start: Estimated saving = Money in hand − total of all estimates.',
        'Example: money in hand ₹30,000, estimates Rent ₹10,000 + Food ₹6,000 + Travel ₹2,000 = ₹18,000 → estimated saving ₹12,000.',
        'Hidden items are left out completely, as if they were never set.',
      ] },
      { id: 'moves', q: 'What changes the estimated saving during the month?', a: [
        '• An item going over its estimate: the extra comes off your saving (Food spent ₹6,500 of ₹6,000 → −₹500).',
        '• An item marked done below its estimate: the unspent part is added.',
        '• Income not linked to an item ("Unplanned"): added in full.',
        '• Income linked to an item, such as a refund: it lowers that item\'s spending. It moves the saving only when the item was over its estimate or is marked done (Food spent ₹6,500 of ₹6,000, ₹300 refund → +₹300).',
        '• An expense not linked to any item: taken off in full.',
        '• Changing an estimate or the money in hand: the difference.',
        'Spending within an estimate does not change the saving: that money was already planned.',
      ] },
      { id: 'approve', q: 'What are "saving changes waiting for approval"?', a: [
        'Every change above first appears as pending. The top bar shows the approved saving and a chip like "2 pending −₹500". Tap it (or More → Alerts) to see each change and approve it. Approved saving + pending changes = the saving the app works out now.',
        'This way nothing moves your saving figure without you seeing it.',
      ] },
      { id: 'forecast', q: 'What is the forecast saving?', a: [
        'Where your saving is heading by month end if you keep spending at your current pace. It starts from the estimated saving and, for each open item, adds what you are likely to save on it or takes off what you are likely to overspend.',
        'Forecast saving = estimated saving + Σ (larger of estimate or spent − item forecast).',
      ] },
      { id: 'itemforecast', q: 'How is an item\'s month-end forecast worked out?', a: [
        'Fixed and occasional items: the estimate, or what you already spent if that is more.',
        'Daily items: what you spent so far + the rest of the estimate, scaled by your pace. People usually spend more early in the month, so the app expects about 65% of a daily item in the first 18 days and 35% after. If you are ahead of that pattern the forecast goes up; behind it, down. In the first week your pace is blended with the plan, so one big day does not swing it too much.',
      ] },
      { id: 'oneoff', q: 'What is a "one-off" expense?', a: [
        'Tick "One-off" in the entry form for an unusual payment on a daily item (for example a party dinner on Food). It still counts as spent, but it is left out of your pace, so it does not make the forecast think every day will be that expensive.',
      ] },
      { id: 'negative', q: 'My saving is negative / says "Shortfall". What does it mean?', a: [
        'Your estimates plus overspending are more than the money you hold. Reduce an estimate, mark finished items done, or add income you expect. The red figure is the amount you are short.',
      ] },
    ],
  },
  {
    id: 'daily', title: 'Daily limit and item status', icon: '📊', items: [
      { id: 'limit', q: 'How is "Today\'s limit" worked out?', a: [
        'Today\'s limit = (estimate − spent before today) ÷ days left in the month (today included).',
        'Example: Food ₹6,000 in a 30-day month. On the 11th you have spent ₹2,000 → (6,000 − 2,000) ÷ 20 days = ₹200 for today.',
        'It never goes below ₹0, and it is worked out fresh every day, so spending less today raises tomorrow\'s limit.',
      ] },
      { id: 'can', q: 'What is "Can still spend today"?', a: [
        'Today\'s limit minus what you already spent today on that item. Home adds these up for all daily items as "Safe to spend today".',
      ] },
      { id: 'remaining', q: 'What is "Remaining"?', a: [
        'Estimate − spent so far this month. It turns red (negative) when the item is over its estimate.',
      ] },
      { id: 'status', q: 'What do Safe, Watch, Critical, Overspend risk and Exceeded mean?', a: [
        'Safe: under 75% spent and the forecast is within the estimate.',
        'Overspend risk: under 75% spent, but at this pace the item will finish above its estimate.',
        'Watch: 75% or more of the estimate spent.',
        'Critical: 90% or more spent.',
        'Exceeded: more than the estimate spent.',
        'Completed: the item is marked done.',
      ] },
      { id: 'alerts', q: 'When do I get an alert?', a: [
        'When an item moves into Overspend risk, Watch, Critical or Exceeded, an alert appears under the bell at the top. Tap it to see which item and why.',
      ] },
    ],
  },
  {
    id: 'entries', title: 'Entries', icon: '🧾', items: [
      { id: 'add', q: 'How do I add an expense, income or transfer?', a: [
        'Use + Add expense, + Add income or ⇄ Transfer on Home. Enter the amount, pick the account and the estimate item ("Unplanned" if none), then Save. Income can be linked to an item too, for example a refund for something you bought for it: it then counts against that item\'s spending. A transfer moves money between your own accounts and does not change your saving.',
      ] },
      { id: 'preview', q: 'What is the preview line in the entry form?', a: [
        'Before you save, the form shows what the entry will do: how much of the item is left, today\'s limit, the item status and the change to your estimated and forecast saving. It is worked out by the same engine that saves entries, and nothing is saved until you tap Save.',
      ] },
      { id: 'photo', q: 'How do I attach a bill photo?', a: [
        'In the entry form tap "Add photo" and take a picture or pick one from the gallery. The app shrinks it to under 300 KB before saving. One photo per entry; you can view, replace or remove it. Entries with a photo show 📎 in lists. The photo is included in your backup.',
      ] },
      { id: 'tags', q: 'What are tags for?', a: [
        'Short labels like "office" or "trip-goa" to group entries across categories. Type them separated by commas or tap a suggested one. You can filter Entries and Reports by a tag.',
      ] },
      { id: 'editdel', q: 'How do I edit or delete an entry?', a: [
        'Tap the entry in any list to open it, change it and Save, or Delete it. Right after deleting, tap Undo in the message at the bottom to bring it back.',
      ] },
      { id: 'backdate', q: 'Can I add an entry for an earlier day?', a: [
        'Yes, change the date in the form. Figures for that month (and a closed month\'s record) update. Future dates are not allowed.',
      ] },
      { id: 'filter', q: 'How do I find old entries?', a: [
        'Open Entries, choose the period and use Filters (type, account, category, estimate, dates, amount, tag) or search the text. Tapping a part of a report graph also opens the matching entries.',
      ] },
      { id: 'estfilter', q: 'How do I see every entry of one estimate item?', a: [
        'On Plan, tap the item and then See all: Entries opens with only that item\'s entries. Or open Entries → Filters → Estimate and pick the item (items are listed under their month), or "Unplanned" for entries with no estimate. A banner names the estimate; tap Clear to see everything again.',
      ] },
      { id: 'daytotal', q: 'What are the In and Out amounts on each day?', a: [
        'On Entries each day shows that day\'s total income (In) and expense (Out); transfers are in neither. Home shows today\'s In and Out next to Today. Hidden entries count only while you show them (lock button); the day-end alarm never counts them. While older entries are still loading (Load more), the oldest day shows no total, because some of its entries are not loaded yet.',
      ] },
    ],
  },
  {
    id: 'days', title: 'Day-end alarms and pending days', icon: '⏰', items: [
      { id: 'why', q: 'Why does the app ring at day end?', a: [
        'So that no spending is forgotten. Each day must be confirmed: either you added all its entries ("Completed") or there were none ("No transactions"). The alarms (10 to 30) ring at the times you choose until the day is confirmed.',
      ] },
      { id: 'donebar', q: 'What is the "Done for today" bar?', a: [
        'In the phone app, a "Done for today" bar sits above the bottom menu on every screen. Tap it and confirm when today\'s entries are complete: it does the same as the alarm\'s Done for today, so today\'s remaining day-end alarms stop. It then shows "✓ Done for today" (also after you tap Done on the alarm) and is ready again the next day. It is for today only; earlier days are in More → Pending days.',
      ] },
      { id: 'pending', q: 'What is a pending day?', a: [
        'A past day that was not confirmed yet. Its entries may be missing, so budgets and the forecast may be off. A warning shows on Home, Plan and the item screens until every pending day is confirmed. Fix it in More → Pending days.',
      ] },
      { id: 'pendingvs', q: 'Pending days vs pending saving changes: what is the difference?', a: [
        'Pending days are days you have not confirmed. Pending saving changes are changes to your estimated saving waiting for your approval. They are separate lists.',
      ] },
    ],
  },
  {
    id: 'accounts', title: 'Accounts and balances', icon: '🏦', items: [
      { id: 'balance', q: 'How is an account balance worked out?', a: [
        'Opening balance + income − expenses ± transfers on that account. Hidden entries are not counted in any balance while hidden; while you show them (lock button) they are.',
      ] },
      { id: 'mismatch', q: 'My balance does not match my bank. Why?', a: [
        'Usually an entry is missing or has the wrong account, or a day is still pending. Check Entries for that account, or adjust the opening balance in More → Accounts.',
      ] },
    ],
  },
  {
    id: 'reports', title: 'Reports and sharing', icon: '📈', items: [
      { id: 'reports', q: 'What is in Reports?', a: [
        'Income (that month\'s money in hand + the income entries of the period), expense, balance and savings rate, spending by category, estimate and account, daily and monthly trends, a calendar of spending (for up to 2 months), all spends (every expense, largest first, 10 to a page), a comparison with the same period last year, and unusual spending. The shared file has the estimate share and all spends too.',
      ] },
      { id: 'drill', q: 'Can I see the entries behind a graph?', a: [
        'Yes. Tap a bar, slice, point or calendar day: Entries opens with exactly those entries. "Back to report" returns you.',
      ] },
      { id: 'rfilter', q: 'How do report filters work?', a: [
        'Pick a category, account, tag and/or estimate at the top of Reports. Every figure, graph and the shared file then cover only matching entries, and the file\'s header names the filter. An estimate with the same name in several months counts as one; "Unplanned" covers entries with no estimate. The estimated saving is not shown while a filter is on, because it is for the whole plan.',
      ] },
      { id: 'unusual', q: 'What counts as "unusual spending"?', a: [
        'A category is flagged when it is at least 1.5 times its average of the previous 3 months and at least ₹500 more. A single entry is flagged when it is at least 3 times that category\'s usual entry (and ₹500 more).',
      ] },
      { id: 'share', q: 'How do I share a report on WhatsApp?', a: [
        'Tap Share on WhatsApp on Reports and pick a saved contact, a phone contact or type a number: WhatsApp opens that chat with the report attached. The app does not read your phone\'s contacts, so it cannot check the number first: if the number is not on WhatsApp, WhatsApp itself tells you. Report options let you choose pages and leave out amounts or notes; preview the file (full screen too) before sending. The file stays under 5 MB.',
      ] },
      { id: 'rate', q: 'What is the savings rate?', a: [
        'Savings rate = (income − expenses) ÷ income, as a percentage. On Reports, income is that month\'s money in hand + the income entries of the period, and Balance = that income − expenses.',
      ] },
    ],
  },
  {
    id: 'privacy', title: 'Hidden entries, lock and security', icon: '🔒', items: [
      { id: 'hidden', q: 'What is a hidden entry or hidden item?', a: [
        'Something private you still want to record. While hidden, entries and items are not counted in your estimated saving, balances, reports or any total. Tap the lock button and choose which of them to show, or Show all, for 1 minute: the ones you chose show and every figure counts them, as if they were never hidden. The rest stay hidden and uncounted. Their notes and photos are encrypted on your phone before they are sent.',
      ] },
      { id: 'unlock', q: 'How do I see hidden entries?', a: [
        'Tap the lock at the top and enter your password, pattern or fingerprint. A list of your hidden items and hidden entries opens: tick the ones you want (for example only the 1st and 3rd) and tap Show selected, or tap Show all. Hidden recurring entries show only with Show all. Reports "Include hidden" uses the same list. They show for 1 minute (the countdown is next to the lock) and hide again after that, or when you tap the lock again. The lock button only shows or hides hidden entries; it never locks the app.',
      ] },
      { id: 'loginforgot', q: 'I forgot my login password. What now?', a: [
        'On the Log in screen tap "Forgot password?". Enter your email and either your app password or your recovery key, then choose a new login password. You are logged in right away and every other phone is logged out. Your app password and your data stay as they are.',
        'This works only if you set an app password in the app. No email is sent.',
      ] },
      { id: 'recovery', q: 'I forgot my app password. What now?', a: [
        'On the unlock screen tap "Forgot password?" and enter the recovery key you saved during setup, then set a new password. Without the password or the recovery key, hidden notes and photos cannot be read by anyone, including us.',
      ] },
      { id: 'applock', q: 'Can I lock the whole app?', a: [
        'Yes, turn on App lock in More → Security and privacy. The app then asks to unlock every time it opens.',
      ] },
      { id: 'ads', q: 'Does the app track me or show ads?', a: [
        'No. There are no ads, trackers or analytics in the app.',
      ] },
    ],
  },
  {
    id: 'subscription', title: 'Free month and subscription', icon: '⭐', items: [
      { id: 'free', q: 'Is Hisabdoot free?', a: [
        'The first month is free, with every feature. It starts when you first sign in on your phone, and each phone gets one free month: a new account on the same phone starts without it. The top bar shows "Free plan: N days left". After that you need a subscription to keep using the app.',
      ] },
      { id: 'plans', q: 'What plans are there?', a: [
        '₹99 a month, ₹249 every 3 months, ₹449 every 6 months or ₹799 a year. All renew automatically (autopay) until you cancel. The longer plans cost less per month. Open them from More → Subscription or the free plan chip at the top.',
      ] },
      { id: 'pay', q: 'How do I pay?', a: [
        'Tap Buy on a plan. Google Play\'s own payment sheet opens: pay with UPI, a card or any other method Play offers on your Google account. Hisabdoot never sees your card or UPI details. Each renewal is charged by Google Play.',
      ] },
      { id: 'ends', q: 'What happens when the free month or my plan ends?', a: [
        'Only the subscription screen opens until you subscribe; nothing else in the app, including export and backup, can be used. Your data stays safe on the server and is all there again once you subscribe. You can still log out.',
      ] },
      { id: 'cancel', q: 'How do I cancel or change my plan?', a: [
        'More → Subscription → Manage in Google Play (or Play Store → Profile → Payments and subscriptions). After you cancel, the app keeps working until the end of the period you paid for.',
      ] },
      { id: 'newphone', q: 'I changed my phone. Do I pay again?', a: [
        'No. The plan belongs to your Hisabdoot account. Log in on the new phone with the same Google account in Play Store and tap Restore purchase on the subscription screen if the app asks.',
      ] },
      { id: 'offline', q: 'Does it work offline?', a: [
        'Yes, for up to 7 days the app trusts the plan it last saw. After that it needs the internet once to check your plan.',
      ] },
    ],
  },
  {
    id: 'backup', title: 'Backup and restore', icon: '☁️', items: [
      { id: 'backup', q: 'Is my data backed up?', a: [
        'Your data is stored on the server. On top of that, the app makes a daily encrypted backup to your Google Drive once you unlock, and you can save a backup file from More → Backup and restore.',
      ] },
      { id: 'restore', q: 'How do I restore a backup?', a: [
        'More → Backup and restore, choose the backup file, then "Replace my data". Restoring replaces all your current data with the backup and cannot be undone, so the app asks you to confirm first.',
      ] },
      { id: 'phone', q: 'I changed my phone. How do I get my data?', a: [
        'Install Hisabdoot and log in with the same account. Everything on the server comes back. Unlock with your password (or recovery key) to read hidden notes and photos.',
      ] },
    ],
  },
];

/** Case-insensitive search over questions and answers. */
export function searchFaq(query: string, sections: FaqSection[] = FAQ): FaqSection[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return sections;
  return sections
    .map((s) => ({ ...s, items: s.items.filter((f) => {
      const text = `${s.title} ${f.q} ${f.a.join(' ')}`.toLowerCase();
      return words.every((w) => text.includes(w));
    }) }))
    .filter((s) => s.items.length > 0);
}
