import { NextResponse } from 'next/server';
import { singleLine, validateContact, type ContactInput } from '@/lib/contact';

export const runtime = 'nodejs';

/**
 * POST /api/contact
 * Sends the message to your inbox through Resend (https://resend.com) — no extra npm dependency.
 *
 * Environment variables (set in .env.local / your host):
 *   RESEND_API_KEY      required  — API key from Resend
 *   CONTACT_TO_EMAIL    required  — where messages are delivered (your inbox)
 *   CONTACT_FROM_EMAIL  optional  — verified sender, e.g. "Portfolio <hello@yourdomain.com>"
 *                                   (defaults to Resend's test sender, which only delivers to your own Resend account email)
 *
 * Wanting your existing backend instead? Replace the fetch() below, or set
 * NEXT_PUBLIC_CONTACT_ENDPOINT to your API URL and the form will post there with the same JSON shape.
 */

// best-effort per-instance rate limit (serverless instances are short-lived; use Redis/Upstash for strict limits)
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 5;

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  return recent.length > MAX_HITS;
}

export async function POST(req: Request) {
  let body: Partial<ContactInput>;
  try {
    body = (await req.json()) as Partial<ContactInput>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }

  // honeypot: pretend success so bots learn nothing
  if (body.website && String(body.website).trim() !== '') return NextResponse.json({ ok: true });

  const errors = validateContact(body);
  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ ok: false, error: 'Please check the highlighted fields.', fields: errors }, { status: 422 });
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (limited(ip)) {
    return NextResponse.json({ ok: false, error: 'Too many messages in a short time. Please try again later.' }, { status: 429 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) {
    return NextResponse.json(
      { ok: false, error: 'The contact service isn’t configured yet. Please use the email address above.' },
      { status: 503 },
    );
  }

  const name = singleLine(String(body.name));
  const email = singleLine(String(body.email));
  const message = String(body.message).trim();

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL || 'Portfolio <onboarding@resend.dev>',
        to: [to],
        reply_to: email,
        subject: `Portfolio message from ${name}`.slice(0, 120),
        text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
      }),
    });
    if (!res.ok) {
      console.error('[contact] Resend error', res.status, await res.text().catch(() => ''));
      return NextResponse.json({ ok: false, error: 'Couldn’t send your message right now. Please try again or email me directly.' }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[contact] send failed', err);
    return NextResponse.json({ ok: false, error: 'Network problem while sending. Please try again.' }, { status: 502 });
  }
}
