'use client';

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { validateContact, LIMITS, type ContactErrors, type ContactInput } from '@/lib/contact';

type Status = 'idle' | 'sending' | 'success' | 'error';

const ENDPOINT = process.env.NEXT_PUBLIC_CONTACT_ENDPOINT || '/api/contact';

/**
 * Premium contact form: animated focus lines, inline validation, unique submit-button states
 * (light sweep while sending, check on success, shake on error). Posts JSON to /api/contact.
 */
export default function ContactForm({ fallbackEmail }: { fallbackEmail?: string }) {
  const [values, setValues] = useState<ContactInput>({ name: '', email: '', message: '', website: '' });
  const [errors, setErrors] = useState<ContactErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof ContactErrors, boolean>>>({});
  const [status, setStatus] = useState<Status>('idle');
  const [note, setNote] = useState('');
  const btn = useRef<HTMLButtonElement>(null);

  const onChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const next = { ...values, [e.target.name]: e.target.value };
    setValues(next);
    if (touched[e.target.name as keyof ContactErrors]) setErrors(validateContact(next));
    if (status === 'error' || status === 'success') setStatus('idle');
  };
  const onBlur = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const k = e.target.name as keyof ContactErrors;
    setTouched((t) => ({ ...t, [k]: true }));
    setErrors(validateContact(values));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (status === 'sending') return;
    const found = validateContact(values);
    setErrors(found);
    setTouched({ name: true, email: true, message: true });
    if (Object.keys(found).length > 0) {
      setStatus('error');
      setNote('Please fix the highlighted fields.');
      return;
    }
    setStatus('sending');
    setNote('');
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; fields?: ContactErrors };
      if (res.ok && json.ok) {
        setStatus('success');
        setNote('Message sent — thank you! I’ll get back to you soon.');
        setValues({ name: '', email: '', message: '', website: '' });
        setTouched({});
        setErrors({});
      } else {
        if (json.fields) setErrors(json.fields);
        setStatus('error');
        setNote(json.error ?? 'Something went wrong. Please try again.');
      }
    } catch {
      setStatus('error');
      setNote('Network problem. Please check your connection and try again.');
    }
  };

  const field = (name: keyof ContactErrors, label: string, props: { type?: string; autoComplete?: string; textarea?: boolean; max: number }) => {
    const err = touched[name] ? errors[name] : undefined;
    const id = `cin-f-${name}`;
    const common = {
      id, name, value: values[name], onChange, onBlur, maxLength: props.max,
      'aria-invalid': err ? true : undefined,
      'aria-describedby': err ? `${id}-err` : undefined,
      placeholder: ' ', // enables :not(:placeholder-shown) floating label
    } as const;
    return (
      <div className={`cin-field${err ? ' has-error' : ''}`} data-field={name}>
        {props.textarea ? (
          <textarea {...common} rows={5} autoComplete="off" />
        ) : (
          <input {...common} type={props.type ?? 'text'} autoComplete={props.autoComplete} />
        )}
        <label htmlFor={id}>{label}</label>
        <span className="cin-field-line" aria-hidden="true" />
        {err && (
          <p id={`${id}-err`} className="cin-field-err" role="alert">
            {err}
          </p>
        )}
      </div>
    );
  };

  return (
    <form className="cin-form" onSubmit={onSubmit} noValidate aria-label="Contact form">
      {field('name', 'Your name', { autoComplete: 'name', max: LIMITS.nameMax })}
      {field('email', 'Your email', { type: 'email', autoComplete: 'email', max: LIMITS.emailMax })}
      {field('message', 'Your message', { textarea: true, max: LIMITS.messageMax })}

      {/* honeypot — hidden from people and assistive tech */}
      <div className="cin-hp" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={onChange} />
        </label>
      </div>

      <button ref={btn} type="submit" className={`cin-submit is-${status}`} disabled={status === 'sending'}>
        <span className="cin-submit-sweep" aria-hidden="true" />
        <span className="cin-submit-label">
          {status === 'sending' ? 'Sending…' : status === 'success' ? 'Sent ✓' : status === 'error' ? 'Try again' : 'Send message'}
        </span>
        <span className="cin-submit-arrow" aria-hidden="true">→</span>
      </button>

      <p className={`cin-form-note is-${status}`} role={status === 'error' ? 'alert' : 'status'} aria-live="polite">
        {note}
        {status === 'error' && fallbackEmail && (
          <>
            {' '}
            <a href={`mailto:${fallbackEmail}`}>Email directly</a>
          </>
        )}
      </p>
    </form>
  );
}
