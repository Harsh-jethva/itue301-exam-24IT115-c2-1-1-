import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, token, role, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('patient@charusat.edu.in');
  const [password, setPassword] = useState('medislot123');
  const [selectedRole, setSelectedRole] = useState('patient');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isAuthenticated = Boolean(token && user);
  const redirectTarget = location.state?.from?.pathname;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Email address is required.');
      return;
    }

    if (!password.trim()) {
      setError('Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      await login({
        email: email.trim(),
        password,
        role: selectedRole,
      });

      if (redirectTarget) {
        navigate(redirectTarget, { replace: true });
      } else {
        navigate(selectedRole === 'doctor' ? '/doctor' : '/book', { replace: true });
      }
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page page--centered">
      <div className="card auth-card">
        <div className="auth-card__header">
          <span className="pill pill--brand">CHARUSAT Clinic Portal</span>
          <h1>Sign in to MediSlot</h1>
          <p className="text-muted">
            Book in-person or video consultations with clinic specialists.
          </p>
        </div>

        {isAuthenticated && (
          <div className="alert alert--info" role="status">
            Signed in as <strong>{user.name}</strong> ({role}). You can continue to your
            appointments or switch accounts below.
          </div>
        )}

        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        <form className="form" onSubmit={handleSubmit} noValidate>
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
              placeholder="Enter password"
              required
            />
          </div>

          <div className="form__group">
            <label htmlFor="login-role" className="form__label">
              Account Role
            </label>
            <select
              id="login-role"
              name="role"
              className="form__control"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
            >
              <option value="patient">Patient</option>
              <option value="doctor">Doctor</option>
            </select>
          </div>

          <button
            type="submit"
            className="btn btn--primary btn--full"
            disabled={submitting}
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </section>
  );
}
