import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Sheet } from '../ui/Sheet';
import { T } from '../ui/Text';
import { StripeCheckout } from '../ui/StripeCheckout';
import type { CheckoutSession } from '../store/cloud';

/** Bottom drawer holding Stripe's payment form, so paying never leaves the app. */
export function CheckoutSheet({ session, onClose, onComplete, onError }: { session: CheckoutSession | null; onClose: () => void; onComplete: (s: CheckoutSession) => void; onError: (m: string) => void }) {
  const { height } = useWindowDimensions();
  return (
    <Sheet visible={!!session} onClose={onClose} title="Secure payment" scroll={false}>
      {session ? (
        <View style={{ height: Math.min(height * 0.78, 760), gap: 10 }}>
          <StripeCheckout clientSecret={session.clientSecret} publishableKey={session.publishableKey} onComplete={() => onComplete(session)} onError={onError} />
          <T v="caption" tone="mute" align="center">
            Card details go straight to Stripe. AuraFinance never sees or stores them.
          </T>
        </View>
      ) : null}
    </Sheet>
  );
}
