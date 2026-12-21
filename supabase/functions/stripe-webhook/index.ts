// Supabase Edge Function: stripe-webhook
// Keeps public.entitlements in sync with Stripe subscriptions. This is the ONLY writer of that table.
//
// Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided).
// Deploy WITHOUT JWT verification (Stripe cannot send one):  supabase functions deploy stripe-webhook --no-verify-jwt
// Stripe: add a webhook endpoint for  checkout.session.completed, customer.subscription.updated,
//         customer.subscription.deleted  pointing at  https://<project>.functions.supabase.co/stripe-webhook
import { createClient } from 'npm:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const enc = new TextEncoder();

async function verify(payload: string, header: string, secret: string): Promise<boolean> {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  const t = parts['t'];
  const sig = parts['v1'];
  if (!t || !sig || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${payload}`));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex.length === sig.length && hex.split('').every((ch, i) => ch === sig[i]);
}

async function stripeGet(path: string) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${Deno.env.get('STRIPE_SECRET_KEY')}` } });
  return r.json();
}

async function apply(userId: string | null, customer: string, sub: { status: string; current_period_end?: number; items?: { data: { current_period_end?: number }[] } }) {
  const end = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  const active = ['active', 'trialing', 'past_due'].includes(sub.status);
  const row = { plan: active ? 'pro' : 'free', pro_until: end ? new Date(end * 1000).toISOString() : null, provider: 'stripe', provider_customer: customer, updated_at: new Date().toISOString() };
  if (userId) await admin.from('entitlements').upsert({ user_id: userId, ...row }, { onConflict: 'user_id' });
  else await admin.from('entitlements').update(row).eq('provider_customer', customer);
}

Deno.serve(async (req) => {
  const body = await req.text();
  const ok = await verify(body, req.headers.get('stripe-signature') ?? '', Deno.env.get('STRIPE_WEBHOOK_SECRET')!);
  if (!ok) return new Response('bad signature', { status: 400 });

  const event = JSON.parse(body);
  const obj = event.data.object;
  if (event.type === 'checkout.session.completed' && obj.mode === 'subscription') {
    const sub = await stripeGet(`subscriptions/${obj.subscription}`);
    await apply(obj.client_reference_id ?? null, obj.customer, sub);
  } else if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    await apply(null, obj.customer, event.type === 'customer.subscription.deleted' ? { ...obj, status: 'canceled' } : obj);
  }
  return new Response('ok');
});
