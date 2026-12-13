import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { auth, billingApi, type BillingStatus } from '../../lib/api';
import { useAuthStore } from '../../store/auth';
import { useUIStore } from '../../store';
import { Shield } from '../../components/ui';
import {
  PLANS, savingPct, perMonth, playProducts, playBuy, playRestore, playManage, billingAvailable,
  trialDaysLeft, billingErrorText, type PlanInfo,
} from '../../lib/billing';

interface Props {
  /** paywall: the free month ended, nothing else is reachable. */
  mode: 'paywall' | 'welcome' | 'screen';
  onSkip?: () => void;
}

const dateOf = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/**
 * 13 Dec 2026 (Hisabdoot Subscription Plan): free first month, then ₹99 a month, ₹249 a
 * quarter, ₹449 half-yearly or ₹799 a year by autopay through Google Play.
 */
export default function SubscriptionScreen({ mode, onSkip }: Props) {
  const qc = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id ?? '');
  const setSub = useUIStore((s) => s.setSub);
  const [busy, setBusy] = useState<string>('');
  const [err, setErr] = useState('');
  /** Where the message shows: the plan whose Buy was tapped, or '' for the buttons below. */
  const [errAt, setErrAt] = useState('');
  const [done, setDone] = useState('');

  const st = useQuery<BillingStatus>({ queryKey: ['billing'], queryFn: () => billingApi.status() });
  const products = useQuery({
    queryKey: ['play-products'],
    queryFn: () => playProducts(PLANS.map((p) => p.id)),
    enabled: billingAvailable(),
    staleTime: 3600_000,
    retry: 1,
  });
  const play = (id: string) => products.data?.find((p) => p.productId === id);
  const s = st.data;
  const days = trialDaysLeft(s);

  async function afterVerify(next: BillingStatus) {
    qc.setQueryData(['billing'], next);
    if (next.state === 'active') {
      setErrAt(''); // the plan list goes away once active
      setDone('Thank you! Your plan is active.');
      await qc.invalidateQueries();
    }
  }

  async function buy(p: PlanInfo) {
    setErr(''); setDone(''); setErrAt(p.id);
    const pp = play(p.id);
    if (!billingAvailable()) { setErr('Buy your plan from the Hisabdoot Android app.'); return; }
    if (!pp) { setErr(billingErrorText(new Error('load_products_first'))); void products.refetch(); return; }
    setBusy(p.id);
    try {
      const purchase = await playBuy(p.id, pp.offerToken, userId);
      if (purchase.pending) { setDone('Payment is pending. Your plan starts as soon as Google Play confirms it.'); return; }
      await afterVerify(await billingApi.verify(p.id, purchase.purchaseToken));
    } catch (e) {
      setErr(billingErrorText(e));
    } finally { setBusy(''); }
  }

  async function restore() {
    setErr(''); setDone(''); setErrAt('');
    setBusy('restore');
    try {
      const list = (await playRestore()).filter((p) => p.productId && !p.pending);
      if (list.length === 0) { setErr('No Hisabdoot plan was found on this Google account.'); return; }
      let last: BillingStatus | null = null;
      for (const p of list) last = await billingApi.verify(p.productId!, p.purchaseToken);
      if (last) {
        await afterVerify(last);
        if (last.state !== 'active') setErr('Your plan on Google Play has ended.');
      }
    } catch (e) {
      setErr(billingErrorText(e));
    } finally { setBusy(''); }
  }

  const current = s?.state === 'active' ? PLANS.find((p) => p.id === s.product_id) : undefined;

  return (
    <div className={mode === 'screen' ? '' : 'lockscreen'} style={mode === 'screen'
      ? { flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '0 16px 28px', display: 'flex', flexDirection: 'column', gap: 10 }
      : { flex: 1, minHeight: '100%', overflowY: 'auto', justifyContent: 'flex-start', padding: '32px 16px 28px' }}>
      {mode === 'screen' && (
        <div className="shead">
          <button className="hbtn" onClick={() => setSub(null)} aria-label="Back">‹</button>
          <h2 style={{ flex: 1, fontSize: 20, fontWeight: 800, margin: 0 }}>Subscription</h2>
        </div>
      )}
      {mode !== 'screen' && <Shield size={64} />}

      <div className="card tint" style={{ width: '100%' }}>
        {s?.state === 'active' ? (
          <>
            <b>Your plan: {current?.label ?? s.product_id}</b>
            <p className="muted">{s.auto_renewing ? 'Renews' : 'Ends'} on {dateOf(s.expires_at)}.</p>
          </>
        ) : (s?.state === 'expired' || mode === 'paywall') && s?.had_free_month === false ? (
          <>
            <b>This phone has already had its free month</b>
            <p className="muted">Hisabdoot gives one free month per phone. Choose a plan to start using the app.</p>
          </>
        ) : s?.state === 'expired' || mode === 'paywall' ? (
          <>
            <b>Your free month has ended</b>
            <p className="muted">Choose a plan to keep using Hisabdoot. Your data is safe and opens again as soon as your plan starts.</p>
          </>
        ) : (
          <>
            <b>You are on the free plan</b>
            <p className="muted">
              Free for {days ?? 30} more day{days === 1 ? '' : 's'}{s?.trial_ends_at ? ` (until ${dateOf(s.trial_ends_at)})` : ''}.
              After that, choose a plan to keep using the app.
            </p>
          </>
        )}
      </div>

      {s?.state !== 'active' && (
        <div className="list gap" style={{ width: '100%', textAlign: 'left' }}>
          {PLANS.map((p) => {
            const pp = play(p.id);
            const save = savingPct(p);
            return (
              <div className="card" key={p.id}>
                <div className="kv">
                  <span>
                    <b>{p.label}</b>{save > 0 && <span className="chip on" style={{ marginLeft: 8 }}>Save {save}%</span>}
                    <br />
                    <small className="muted">{pp?.price ?? `₹${p.rupees}`} {p.billed}{p.months > 1 ? ` · ₹${perMonth(p)} a month` : ''}</small>
                  </span>
                  <button className="btn sm" onClick={() => void buy(p)} disabled={!!busy} aria-label={`Buy ${p.label}`}>
                    {busy === p.id ? '…' : 'Buy'}
                  </button>
                </div>
                {errAt === p.id && err && <p className="err" role="alert">{err}</p>}
                {errAt === p.id && done && <p className="note" role="status">{done}</p>}
              </div>
            );
          })}
          <p className="muted" style={{ fontSize: 12, textAlign: 'center' }}>Autopay through Google Play. Cancel any time in Google Play; the plan runs until the paid period ends.</p>
        </div>
      )}

      {!errAt && err && <p className="err" role="alert">{err}</p>}
      {!errAt && done && <p className="note" role="status">{done}</p>}

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: '100%', marginTop: 8 }}>
        {s?.state === 'active' ? (
          <button className="btn ghost wide" onClick={() => void playManage(s.product_id ?? undefined)}>Manage in Google Play</button>
        ) : (
          <button className="btn ghost wide" onClick={() => void restore()} disabled={!!busy}>
            {busy === 'restore' ? 'Checking…' : 'Restore purchase'}
          </button>
        )}
        {mode === 'welcome' && onSkip && (
          <button className="btn wide" onClick={onSkip}>Skip, use the free month</button>
        )}
        {mode === 'paywall' && (
          s?.state === 'active'
            ? <button className="btn wide" onClick={() => void qc.invalidateQueries()}>Open Hisabdoot</button>
            : <button className="link" onClick={() => void auth.logout()}>Log out</button>
        )}
      </div>
      <div style={{ height: 24 }} />
    </div>
  );
}
