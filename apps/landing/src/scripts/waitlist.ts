// Early access sign-up. Inserts one row into public.waitlist through the
// Supabase REST API. The publishable key can only insert: RLS allows no reads.

export interface WaitlistEntry {
  name: string;
  shop_name: string;
  phone: string;
  email: string | null;
  town: string;
  shop_type: string | null;
  consent: true;
  source: string;
}

const text = (d: FormData, k: string) => String(d.get(k) ?? '').trim();

export function validate(d: FormData): { entry?: WaitlistEntry; errors: string[] } {
  const errors: string[] = [];
  const name = text(d, 'name');
  const shop = text(d, 'shop_name');
  const phone = text(d, 'phone');
  const email = text(d, 'email');
  const town = text(d, 'town');
  const digits = phone.replace(/\D/g, '');

  if (!name) errors.push('name');
  if (!shop) errors.push('shop_name');
  if (digits.length < 9 || digits.length > 12 || !/^[+\d][\d\s-]*$/.test(phone)) errors.push('phone');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push('email');
  if (!town) errors.push('town');
  if (d.get('consent') !== 'on') errors.push('consent');
  if (errors.length) return { errors };

  return {
    errors,
    entry: {
      name,
      shop_name: shop,
      phone,
      email: email || null,
      town,
      shop_type: text(d, 'shop_type') || null,
      consent: true,
      source: 'landing',
    },
  };
}

export async function submitWaitlist(url: string, key: string, entry: WaitlistEntry): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!url || !key) {
    return { ok: false, message: 'Sign-up is not connected yet. Please contact us using the details below.' };
  }
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/waitlist`, {
      method: 'POST',
      headers: {
        apikey: key,
        // New publishable keys (sb_publishable_...) are not JWTs and go on the apikey header only.
        // A legacy anon key is a JWT and is also sent as a Bearer token.
        ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(entry),
    });
    if (res.ok) return { ok: true };
    return { ok: false, message: 'We could not save your details. Check them and try again, or contact us using the details below.' };
  } catch {
    return { ok: false, message: 'We could not reach the server. Check your connection and try again.' };
  }
}
