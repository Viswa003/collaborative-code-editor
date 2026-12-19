import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { CodeLogoIcon, MoonIcon, SparkleIcon, SunIcon } from '../common/Icons';
import '../../styles/auth.css';

export function AuthPage() {
  const { login, signup } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();

  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isLogin = mode === 'login';

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmed = username.trim();
    if (trimmed.length < 2) {
      setError('Username must be at least 2 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!isLogin && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const user = isLogin
        ? await login(trimmed, password)
        : await signup(trimmed, password);
      toast.success(isLogin ? `Welcome back, ${user.username}!` : `Account created. Welcome, ${user.username}!`);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <button
        className="btn btn-secondary btn-icon auth-theme-toggle"
        onClick={toggleTheme}
        title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
      </button>

      <aside className="auth-hero">
        <div className="auth-brand">
          <div className="brand-mark">
            <CodeLogoIcon size={19} />
          </div>
          <div className="auth-brand-text">
            <span className="auth-brand-name">CoCoEd</span>
            <span className="auth-brand-tag">Real-time Collaborative IDE</span>
          </div>
        </div>

        <div className="auth-hero-body">
          <div className="auth-pill">
            <SparkleIcon size={13} />
            Built for pair programming & team reviews
          </div>
          <h1 className="auth-hero-title">
            Code together in <span>real time</span>, zero setup.
          </h1>
          <p className="auth-hero-desc">
            Create multi-file rooms, sync edits instantaneously, run JavaScript & HTML/CSS live,
            chat with snippets, and restore version snapshots anytime.
          </p>

          <div className="hero-editor-card">
            <div className="hero-editor-bar">
              <div className="hero-dots">
                <span style={{ background: '#ef4444' }} />
                <span style={{ background: '#f59e0b' }} />
                <span style={{ background: '#22c55e' }} />
              </div>
              <span className="hero-file-tab">workspace / index.js</span>
              <div className="hero-presence">
                <span className="hero-presence-dot" style={{ background: '#6366f1' }}>A</span>
                <span className="hero-presence-dot" style={{ background: '#ec4899' }}>M</span>
                <span className="hero-presence-dot" style={{ background: '#14b8a6' }}>K</span>
              </div>
            </div>
            <pre className="hero-code">
              <span className="cm">{'// Live room: K7M2P9 — 3 developers active'}</span>{'\n'}
              <span className="kw">function</span> <span className="fn">shipFeature</span>(team) {'{\n'}
              {'  '}<span className="kw">const</span> status = team.<span className="fn">map</span>((dev) =&gt; <span className="str">`✓ ${'{dev}'} synced`</span>);
              <span className="cursor-tag">Maya</span>{'\n'}
              {'  '}<span className="kw">return</span> status.<span className="fn">join</span>(<span className="str">' · '</span>);{'\n'}
              {'}\n'}
              console.<span className="fn">log</span>(<span className="fn">shipFeature</span>([<span className="str">'Alex'</span>, <span className="str">'Maya'</span>, <span className="str">'Kai'</span>]));
            </pre>
          </div>
        </div>

        <div className="auth-features">
          <div className="auth-feature-item">
            <strong>Multi-file Sync</strong>
            Instant collaboration across 17 languages.
          </div>
          <div className="auth-feature-item">
            <strong>Live Runner</strong>
            Sandboxed JS console & HTML/CSS preview.
          </div>
          <div className="auth-feature-item">
            <strong>Version History</strong>
            Save & restore named room snapshots.
          </div>
        </div>
      </aside>

      <main className="auth-form-panel">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <div className="brand-mark">
              <CodeLogoIcon size={18} />
            </div>
            <span>CoCoEd</span>
          </div>

          <h2 className="auth-card-title">{isLogin ? 'Welcome back' : 'Create account'}</h2>
          <p className="auth-card-subtitle">
            {isLogin
              ? 'Sign in to access your collaborative rooms.'
              : 'Get started in seconds — free and instant.'}
          </p>

          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              className={`auth-tab ${isLogin ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`auth-tab ${!isLogin ? 'active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="auth-field">
              <label className="label" htmlFor="auth-username">Username</label>
              <input
                id="auth-username"
                type="text"
                className="input"
                placeholder="e.g. alex.dev"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                required
              />
            </div>

            <div className="auth-field">
              <label className="label" htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                className="input"
                placeholder={isLogin ? 'Enter your password' : 'At least 6 characters'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
              />
            </div>

            {!isLogin && (
              <div className="auth-field">
                <label className="label" htmlFor="auth-confirm">Confirm password</label>
                <input
                  id="auth-confirm"
                  type="password"
                  className="input"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
            )}

            {error && <div className="auth-error">{error}</div>}

            <button
              type="submit"
              className="btn btn-primary auth-submit"
              disabled={submitting}
            >
              {submitting
                ? isLogin
                  ? 'Signing in...'
                  : 'Creating account...'
                : isLogin
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>

          <p className="auth-footer-note">
            {isLogin ? "New to CoCoEd? " : 'Already have an account? '}
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => switchMode(isLogin ? 'signup' : 'login')}
            >
              {isLogin ? 'Create an account' : 'Sign in instead'}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
