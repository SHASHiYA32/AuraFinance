import React, { createElement, useEffect, useRef } from 'react';
import { View } from 'react-native';
import type { StripeCheckoutProps } from './StripeCheckout';

type StripeFn = (pk: string) => {
  initEmbeddedCheckout: (o: { clientSecret: string; onComplete: () => void }) => Promise<{ mount: (el: HTMLElement) => void; destroy: () => void }>;
};

let loading: Promise<StripeFn> | null = null;
function loadStripe(): Promise<StripeFn> {
  const w = window as unknown as { Stripe?: StripeFn };
  if (w.Stripe) return Promise.resolve(w.Stripe);
  if (!loading) {
    loading = new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = 'https://js.stripe.com/basil/stripe.js';
      el.onload = () => (w.Stripe ? res(w.Stripe) : rej(new Error('Stripe did not load')));
      el.onerror = () => {
        loading = null;
        rej(new Error('Could not reach the payment service. Check your connection.'));
      };
      document.head.appendChild(el);
    });
  }
  return loading;
}

/** Web: mounts Stripe's embedded payment form into the page. Card details go straight to Stripe. */
export function StripeCheckout({ clientSecret, publishableKey, onComplete, onError }: StripeCheckoutProps) {
  const host = useRef<HTMLElement | null>(null);
  const cb = useRef({ onComplete, onError });
  cb.current = { onComplete, onError };

  useEffect(() => {
    let dead = false;
    let inst: { destroy: () => void } | null = null;
    void (async () => {
      try {
        const Stripe = await loadStripe();
        const c = await Stripe(publishableKey).initEmbeddedCheckout({ clientSecret, onComplete: () => cb.current.onComplete() });
        if (dead || !host.current) return c.destroy();
        inst = c;
        c.mount(host.current);
      } catch (e) {
        if (!dead) cb.current.onError((e as Error).message || 'Payment form failed to load.');
      }
    })();
    return () => {
      dead = true;
      try {
        inst?.destroy();
      } catch {
        // already gone
      }
    };
  }, [clientSecret, publishableKey]);

  return (
    <View style={{ flex: 1, borderRadius: 20, overflow: 'hidden', backgroundColor: '#fff' }}>
      {createElement('div', { ref: (el: HTMLElement | null) => (host.current = el), style: { height: '100%', overflowY: 'auto' } })}
    </View>
  );
}
