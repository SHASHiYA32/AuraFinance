import React, { useMemo } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

export interface StripeCheckoutProps {
  clientSecret: string;
  publishableKey: string;
  onComplete: () => void;
  onError: (message: string) => void;
}

const safe = (v: string) => JSON.stringify(v).replace(/</g, '\\u003c');

/**
 * Native: Stripe's own payment form, shown inside the app. Card details are typed into Stripe's page, never into
 * AuraFinance code, so the app cannot see or store them.
 */
export function StripeCheckout({ clientSecret, publishableKey, onComplete, onError }: StripeCheckoutProps) {
  const html = useMemo(
    () => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>body{margin:0;background:#fff;font-family:-apple-system,system-ui,sans-serif}#m{padding:28px;text-align:center;color:#666}</style></head><body><div id="m">Loading secure checkout…</div><div id="e"></div>
<script src="https://js.stripe.com/basil/stripe.js" onerror="window.ReactNativeWebView.postMessage(JSON.stringify({t:'error',d:'Could not reach the payment service. Check your connection.'}))"></script>
<script>(function(){function post(t,d){window.ReactNativeWebView.postMessage(JSON.stringify({t:t,d:d}))}
try{var s=Stripe(${safe(publishableKey)});s.initEmbeddedCheckout({clientSecret:${safe(clientSecret)},onComplete:function(){post('complete')}}).then(function(c){var m=document.getElementById('m');if(m)m.remove();c.mount('#e')}).catch(function(e){post('error',String(e&&e.message||e))})}catch(e){post('error',String(e&&e.message||e))}})();</script></body></html>`,
    [clientSecret, publishableKey],
  );

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { t: string; d?: string };
      if (m.t === 'complete') onComplete();
      else if (m.t === 'error') onError(m.d || 'Payment form failed to load.');
    } catch {
      // ignore stray messages
    }
  };

  return (
    <View style={{ flex: 1, borderRadius: 20, overflow: 'hidden', backgroundColor: '#fff' }}>
      <WebView
        source={{ html, baseUrl: 'https://aurafinance-official.vercel.app' }}
        originWhitelist={['https://*', 'about:blank']}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        onError={() => onError('Could not load the payment form. Check your connection.')}
        style={{ flex: 1, backgroundColor: '#fff' }}
      />
    </View>
  );
}
