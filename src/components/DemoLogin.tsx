'use client';

import { useRef, useState, type FormEvent } from 'react';
import BrandMark from '@/components/BrandMark';
import type { DemoRole } from '@/lib/access';
import {
  validateDemoIdentityInput,
  type DemoIdentity,
  type DemoIdentityErrors,
} from '@/lib/demo-identity';

export function DemoLogin({
  initialRole,
  onSubmit,
}: {
  initialRole: DemoRole;
  onSubmit: (identity: DemoIdentity) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<DemoRole>(initialRole);
  const [errors, setErrors] = useState<DemoIdentityErrors>({});
  const [summary, setSummary] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateDemoIdentityInput({ name, email, role });

    if (!result.ok) {
      setErrors(result.errors);
      setSummary('Check the highlighted details and try again.');
      if (result.errors.name) nameRef.current?.focus();
      else emailRef.current?.focus();
      return;
    }

    setErrors({});
    setSummary('');
    onSubmit(result.identity);
  }

  return (
    <main className="demo-login-page">
      <div className="demo-login-decoration" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>

      <section className="demo-login-shell" aria-labelledby="demo-login-title">
        <div className="demo-login-story">
          <div className="demo-login-brand">
            <BrandMark size={72} className="demo-login-mark" alt="BrainSquared" />
            <span>BrainSquared</span>
          </div>
          <div className="demo-login-kicker"><span /> Company memory, made useful</div>
          <h1 id="demo-login-title">Your company&apos;s memory, ready when you are.</h1>
          <p>
            Ask what your team already knows, trace how ideas connect, and turn everyday
            lessons into reusable company knowledge.
          </p>
          <div className="demo-login-benefits" aria-label="What BrainSquared helps with">
            <span>Ask across every department</span>
            <span>See the trail behind each answer</span>
            <span>Keep useful knowledge moving</span>
          </div>
        </div>

        <div className="demo-login-card">
          <div className="demo-login-card-heading">
            <span className="demo-login-step">Local workspace demo</span>
            <h2>Step into BrainSquared</h2>
            <p>Tell us who you are exploring as. You can switch roles inside the dashboard.</p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            {summary && <div className="demo-login-alert" role="alert">{summary}</div>}

            <div className={`demo-login-field${errors.name ? ' has-error' : ''}`}>
              <label htmlFor="demo-login-name">Your name</label>
              <input
                ref={nameRef}
                id="demo-login-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Kyna Quek"
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'demo-login-name-error' : undefined}
              />
              {errors.name && <span id="demo-login-name-error" className="demo-login-error">{errors.name}</span>}
            </div>

            <div className={`demo-login-field${errors.email ? ' has-error' : ''}`}>
              <label htmlFor="demo-login-email">Work email</label>
              <input
                ref={emailRef}
                id="demo-login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'demo-login-email-error' : undefined}
              />
              {errors.email && <span id="demo-login-email-error" className="demo-login-error">{errors.email}</span>}
            </div>

            <fieldset className="demo-login-role-group">
              <legend>Explore as</legend>
              <div className="demo-login-role-options">
                <label className={role === 'employee' ? 'is-selected' : ''}>
                  <input
                    type="radio"
                    name="role"
                    value="employee"
                    checked={role === 'employee'}
                    onChange={() => setRole('employee')}
                  />
                  <span className="demo-login-role-icon" aria-hidden="true">E</span>
                  <span><strong>Employee</strong><small>Ask, explore, and add knowledge.</small></span>
                </label>
                <label className={role === 'executive' ? 'is-selected' : ''}>
                  <input
                    type="radio"
                    name="role"
                    value="executive"
                    checked={role === 'executive'}
                    onChange={() => setRole('executive')}
                  />
                  <span className="demo-login-role-icon" aria-hidden="true">C</span>
                  <span><strong>C-Suite</strong><small>Review, approve, and govern memory.</small></span>
                </label>
              </div>
            </fieldset>

            <button className="demo-login-submit" type="submit">
              <span>Enter BrainSquared</span><span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="demo-login-disclosure">
            <span aria-hidden="true">●</span> Local demo · No password or real account is created.
          </p>
        </div>
      </section>
    </main>
  );
}
