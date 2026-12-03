import { useEffect, useState } from 'react';
import { ApiError } from '../../lib/api';

/** Map login/register API errors to inline messages. retryAt = epoch ms for too_many_attempts. */
export function authErrorMessage(e: unknown): { message: string; retryAt: number | null } {
  if (e instanceof ApiError) {
    if (e.status === 0) return { message: 'You are offline. Connect to the internet and try again.', retryAt: null };
    if (e.message === 'invalid_credentials') return { message: 'Email or password is not correct.', retryAt: null };
    if (e.message === 'email_taken') return { message: 'An account with this email already exists. Log in instead.', retryAt: null };
    if (e.message === 'too_many_attempts') {
      const sec = Number((e.detail as { retry_after?: number } | undefined)?.retry_after ?? 900);
      return { message: 'Too many attempts.', retryAt: Date.now() + sec * 1000 };
    }
    if (e.status === 422) return { message: 'Check your email and password.', retryAt: null };
    if (e.status >= 500) return { message: 'The server is having trouble. Try again in a moment.', retryAt: null };
    return { message: e.message, retryAt: null };
  }
  return { message: 'Something went wrong. Try again.', retryAt: null };
}

export function mmss(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
}

/** Seconds left until `retryAt` (ticks every second). */
export function useCountdown(retryAt: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!retryAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [retryAt]);
  return retryAt ? Math.max(0, Math.ceil((retryAt - now) / 1000)) : 0;
}
