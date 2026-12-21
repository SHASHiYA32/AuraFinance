// Supabase Edge Function: create-checkout
// Creates a Stripe Checkout session for the signed-in user and returns its URL.
//
// Secrets (supabase secrets set ...):
//   STRIPE_SECRET_KEY, STRIPE_PRICE_MONTHLY, STRIPE_PRICE_YEARLY, CHECKOUT_SUCCESS_URL, CHECKOUT_CANCEL_URL
// Deploy: supabase functions deploy create-checkout
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) return json({ error: 'Not signed in' }, 401);

    const { plan } = await req.json();
    const price = plan === 'yearly' ? Deno.env.get('STRIPE_PRICE_YEARLY') : Deno.env.get('STRIPE_PRICE_MONTHLY');
    if (!price) return json({ error: 'Plan is not configured' }, 400);

    const form = new URLSearchParams({
      mode: 'subscription',
      'line_items[0][price]': price,
      'line_items[0][quantity]': '1',
      client_reference_id: user.id,
      customer_email: user.email ?? '',
      success_url: Deno.env.get('CHECKOUT_SUCCESS_URL')!,
      cancel_url: Deno.env.get('CHECKOUT_CANCEL_URL')!,
      allow_promotion_codes: 'true',
    });
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('STRIPE_SECRET_KEY')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
    });
    const session = await res.json();
    if (!res.ok) return json({ error: session?.error?.message ?? 'Stripe error' }, 502);
    return json({ url: session.url });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
