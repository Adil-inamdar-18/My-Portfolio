/**
 * Contact-form validation shared by the browser form and the API route,
 * so both enforce exactly the same rules. Pure functions — no React, no Node APIs.
 */
export interface ContactInput {
  name: string;
  email: string;
  message: string;
  /** honeypot: real visitors never fill this in */
  website?: string;
}

export type ContactErrors = Partial<Record<'name' | 'email' | 'message', string>>;

export const LIMITS = { nameMin: 2, nameMax: 80, messageMin: 10, messageMax: 2000, emailMax: 254 } as const;

// pragmatic email check (RFC-perfect validation is not worth the false negatives)
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

export function validateContact(input: Partial<ContactInput>): ContactErrors {
  const errors: ContactErrors = {};
  const name = (input.name ?? '').trim();
  const email = (input.email ?? '').trim();
  const message = (input.message ?? '').trim();

  if (name.length < LIMITS.nameMin) errors.name = 'Please enter your name.';
  else if (name.length > LIMITS.nameMax) errors.name = `Name is too long (max ${LIMITS.nameMax} characters).`;

  if (!email) errors.email = 'Please enter your email address.';
  else if (email.length > LIMITS.emailMax || !EMAIL_RE.test(email)) errors.email = 'That email address doesn’t look right.';

  if (message.length < LIMITS.messageMin) errors.message = `Tell me a little more (at least ${LIMITS.messageMin} characters).`;
  else if (message.length > LIMITS.messageMax) errors.message = `Message is too long (max ${LIMITS.messageMax} characters).`;

  return errors;
}

/** strips CR/LF so user input can never inject mail headers / extra subject lines */
export function singleLine(s: string): string {
  return s.replace(/[\r\n]+/g, ' ').trim();
}
