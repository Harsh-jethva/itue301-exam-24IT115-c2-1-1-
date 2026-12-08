import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, token, role, sessionMessage, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isAuthenticated = Boolean(token && user);
  const redirectTarget = location.state?.from?.pathname;

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setSuccessMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessMessage('');

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Full name is required.');
        return;
      }
      if (!/^\d{10}$/.test(phone.trim())) {
        setError('Phone number must be exactly 10 digits.');
        return;
      }
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Valid email address is required.');
      return;
    }

    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
        });
        setSuccessMessage('Registration successful. You can now sign in.');
        setMode('login');
        setPassword('');
        return;
      }

      const authResult = await login({
        email: email.trim(),
        password,
      });

      if (redirectTarget) {
        navigate(redirectTarget, { replace: true });
      } else {
        navigate(authResult.role === 'doctor' ? '/doctor' : '/book', { replace: true });
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page page--centered">
      <div className="card auth-card">
        <div className="auth-card__header">
          <span className="pill pill--brand">CHARUSAT Clinic Portal</span>
          <h1>{mode === 'login' ? 'Sign in to MediSlot' : 'Register Patient Account'}</h1>
          <p className="text-muted">
            Book in-person or video consultations with clinic specialists.
          </p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tabs__btn${mode === 'login' ? ' auth-tabs__btn--active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-tabs__btn${mode === 'register' ? ' auth-tabs__btn--active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Register
          </button>
        </div>

        {sessionMessage && (
          <div className="alert alert--error" role="alert">
            {sessionMessage}
          </div>
        )}

        {isAuthenticated && (
          <div className="alert alert--info" role="status">
            Signed in as <strong>{user.name}</strong> ({role}).
          </div>
        )}

        {successMessage && (
          <div className="alert alert--success" role="status">
            {successMessage}
          </div>
        )}

        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        <form className="form" onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <>
              <div className="form__group">
                <label htmlFor="register-name" className="form__label">
                  Full Name
                </label>
                <input
                  id="register-name"
                  name="name"
                  type="text"
                  className="form__control"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nehang Pandya"
                  required
                />
              </div>

              <div className="form__group">
                <label htmlFor="register-phone" className="form__label">
                  Phone Number (10 digits)
                </label>
                <input
                  id="register-phone"
                  name="phone"
                  type="tel"
                  className="form__control"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  required
                />
              </div>
            </>
          )}

          <div className="form__group">
            <label htmlFor="login-email" className="form__label">
              Email Address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              className="form__control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@charusat.edu.in"
              required
            />
          </div>

          <div className="form__group">
            <label htmlFor="login-password" className="form__label">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              className="form__control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn--primary btn--full"
            disabled={submitting}
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Patient Account'}
          </button>
        </form>
      </div>
    </section>
  );
}
