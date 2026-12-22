// Minimal SSLCommerz client. Always the SANDBOX gateway: no real money moves.
import { env } from '../../config/env.ts';
import { HttpError } from '../../lib/http-error.ts';

const SANDBOX = 'https://sandbox.sslcommerz.com';

export const sslczConfigured = () => Boolean(env.SSLCZ_STORE_ID && env.SSLCZ_STORE_PASSWORD);

export interface InitInput {
  tranId: string;
  amount: number;
  customer: { name: string; email: string; phone: string };
  productName: string;
  appointmentId: string;
}

/** Starts a checkout session and returns the gateway page to send the patient to. */
export async function initSession(input: InitInput): Promise<string> {
  // Callbacks go through the site's /api proxy, which forwards them to this server.
  const base = `${env.CLIENT_URL}/api/payments`;
  const body = new URLSearchParams({
    store_id: env.SSLCZ_STORE_ID,
    store_passwd: env.SSLCZ_STORE_PASSWORD,
    total_amount: input.amount.toFixed(2),
    currency: 'BDT',
    tran_id: input.tranId,
    success_url: `${base}/success`,
    fail_url: `${base}/fail`,
    cancel_url: `${base}/cancel`,
    ipn_url: `${base}/ipn`,
    cus_name: input.customer.name,
    cus_email: input.customer.email,
    cus_phone: input.customer.phone,
    cus_add1: 'Dhaka',
    cus_city: 'Dhaka',
    cus_country: 'Bangladesh',
    shipping_method: 'NO',
    num_of_item: '1',
    product_name: input.productName,
    product_category: 'Healthcare',
    product_profile: 'non-physical-goods',
    value_a: input.appointmentId,
  });

  const res = await fetch(`${SANDBOX}/gwprocess/v4/api.php`, { method: 'POST', body });
  const data = (await res.json().catch(() => null)) as
    | { status?: string; GatewayPageURL?: string; failedreason?: string }
    | null;
  if (data?.status !== 'SUCCESS' || !data.GatewayPageURL) {
    console.error('SSLCommerz init failed:', data?.failedreason ?? res.status);
    throw new HttpError(502, 'PAYMENT_GATEWAY_ERROR', 'The payment gateway is not responding. Please try again.');
  }
  return data.GatewayPageURL;
}

export interface Validation {
  status: string;
  tran_id: string;
  val_id: string;
  amount: string;
  currency: string;
  card_type?: string;
  bank_tran_id?: string;
}

/** Asks SSLCommerz whether a val_id is a real, valid payment. Never trust the callback alone. */
export async function validatePayment(valId: string): Promise<Validation | null> {
  const url = new URL(`${SANDBOX}/validator/api/validationserverAPI.php`);
  url.search = new URLSearchParams({
    val_id: valId,
    store_id: env.SSLCZ_STORE_ID,
    store_passwd: env.SSLCZ_STORE_PASSWORD,
    format: 'json',
  }).toString();
  const res = await fetch(url);
  const data = (await res.json().catch(() => null)) as Validation | null;
  return data && (data.status === 'VALID' || data.status === 'VALIDATED') ? data : null;
}
