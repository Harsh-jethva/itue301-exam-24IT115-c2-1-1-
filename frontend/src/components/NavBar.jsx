import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, token, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isAuthenticated = Boolean(token && user);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navLinkClass = (path) =>
    `navbar__link${location.pathname === path ? ' navbar__link--active' : ''}`;

  return (
    <header className="navbar">
      <div className="navbar__inner">
        <Link to={isAuthenticated ? '/book' : '/'} className="navbar__brand">
          <span className="navbar__logo" aria-hidden="true">
            +
          </span>
          <div>
            <span className="navbar__title">MediSlot</span>
            <span className="navbar__subtitle">Clinic Booking</span>
          </div>
        </Link>

        <nav className="navbar__links" aria-label="Primary Navigation">
          {!isAuthenticated && (
            <Link to="/" className={navLinkClass('/')}>
              Login
            </Link>
          )}
          <Link to="/book" className={navLinkClass('/book')}>
            Book Appointment
          </Link>
          <Link to="/my-appointments" className={navLinkClass('/my-appointments')}>
            My Appointments
          </Link>
          <Link to="/doctor" className={navLinkClass('/doctor')}>
            Doctor Panel
          </Link>
        </nav>

        <div className="navbar__user">
          {isAuthenticated ? (
            <>
              <div className="navbar__user-info">
                <span className="navbar__user-name">{user.name}</span>
                <span className="navbar__user-role">{role}</span>
              </div>
              <button type="button" className="btn btn--secondary btn--sm" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <Link to="/" className="btn btn--primary btn--sm">
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
