import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import AppointmentCard from '../components/AppointmentCard';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ALLOWED_TIME_SLOTS, DOCTORS } from '../utils/constants';
import { calculatePayableFee } from '../utils/feeUtils';

const originalFetch = globalThis.fetch;

beforeEach(() => {
  globalThis.fetch = vi.fn(async (url, opts) => {
    const target = String(url);
    if (target.endsWith('/auth/login')) {
      const reqBody = opts?.body ? JSON.parse(opts.body) : {};
      const isDoctor = String(reqBody.email || '').includes('dr.');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            token: 'test-jwt-token',
            user: {
              id: 'u1',
              name: isDoctor ? 'Dr. Patel' : 'Nehang Pandya',
              email: reqBody.email || 'patient@charusat.edu.in',
              role: isDoctor ? 'doctor' : 'patient',
            },
          },
        }),
      };
    }
    if (target.endsWith('/doctors')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: DOCTORS.map((d) => ({ ...d, specialization: d.specialty, isAvailable: true })),
        }),
      };
    }
    if (target.endsWith('/appointments/my')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: [] }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: {} }),
    };
  });
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function AuthProbe() {
  const { user, token, role, login, logout } = useAuth();
  return (
    <div>
      <span data-testid="auth-user">{user ? user.name : 'none'}</span>
      <span data-testid="auth-token">{token || 'none'}</span>
      <span data-testid="auth-role">{role || 'none'}</span>
      <button
        type="button"
        onClick={() => login({ email: 'dr.patel@charusat.edu.in', role: 'doctor' })}
      >
        Trigger Login
      </button>
      <button type="button" onClick={logout}>
        Trigger Logout
      </button>
    </div>
  );
}

describe('MediSlot Phase 1 Verification', () => {
  it('renders LoginPage at / and redirects unauthenticated protected routes to /', () => {
    render(
      <MemoryRouter initialEntries={['/book']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /sign in to medislot/i })).toBeInTheDocument();
  });

  it('redirects unauthenticated /my-appointments to /', () => {
    render(
      <MemoryRouter initialEntries={['/my-appointments']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /sign in to medislot/i })).toBeInTheDocument();
  });

  it('AuthContext manages user, token, role, login() and logout()', async () => {
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(screen.getByTestId('auth-user')).toHaveTextContent('none');
    expect(screen.getByTestId('auth-token')).toHaveTextContent('none');
    expect(screen.getByTestId('auth-role')).toHaveTextContent('none');

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Login' }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-user')).not.toHaveTextContent('none');
      expect(screen.getByTestId('auth-token')).not.toHaveTextContent('none');
      expect(screen.getByTestId('auth-role')).toHaveTextContent('doctor');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Logout' }));

    expect(screen.getByTestId('auth-user')).toHaveTextContent('none');
    expect(screen.getByTestId('auth-token')).toHaveTextContent('none');
    expect(screen.getByTestId('auth-role')).toHaveTextContent('none');
  });

  it('renders AppointmentCard accurately for booked video vs completed in-person', () => {
    const onCancel = vi.fn();

    const { rerender } = render(
      <AppointmentCard
        appointmentNo="MS-2001"
        doctorName="Dr. Meera Shah"
        date="2026-12-15"
        timeSlot="10:30"
        visitType="video"
        status="booked"
        fee={680}
        onCancel={onCancel}
      />
    );

    expect(screen.getByText('15/12/2026')).toBeInTheDocument();
    expect(screen.getByText('VIDEO')).toBeInTheDocument();
    expect(screen.getByText('Booked')).toBeInTheDocument();

    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    fireEvent.click(cancelBtn);
    expect(onCancel).toHaveBeenCalledWith('MS-2001');

    rerender(
      <AppointmentCard
        appointmentNo="MS-2002"
        doctorName="Dr. Aarav Patel"
        date="2026-12-16"
        timeSlot="09:00"
        visitType="in-person"
        status="completed"
        fee={500}
        onCancel={onCancel}
      />
    );

    expect(screen.getByText('16/12/2026')).toBeInTheDocument();
    expect(screen.queryByText('VIDEO')).not.toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('calculates payable fee and renders BookAppointmentPage and MyAppointmentsPage when authenticated', async () => {
    expect(calculatePayableFee(500, 'in-person')).toBe(500);
    expect(calculatePayableFee(850, 'video')).toBe(680);
    expect(calculatePayableFee(849, 'video')).toBe(679);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'patient@charusat.edu.in' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /book an appointment/i })).toBeInTheDocument();
    });

    const timeSlotSelect = await screen.findByLabelText(/time slot/i);
    const slotOptions = Array.from(timeSlotSelect.querySelectorAll('option')).map(
      (opt) => opt.value
    );
    expect(slotOptions).toEqual(ALLOWED_TIME_SLOTS);

    // Default doctor is Dr. Aarav Patel (500), in-person -> ₹500
    expect(screen.getByTestId('payable-fee')).toHaveTextContent('₹500');

    // Switch to Dr. Meera Shah (850) and video -> 80% of 850 = ₹680
    fireEvent.change(screen.getByLabelText(/doctor/i), {
      target: { value: DOCTORS[1].id },
    });
    expect(screen.getByTestId('payable-fee')).toHaveTextContent('₹850');

    fireEvent.click(screen.getByLabelText(/video consultation/i));
    expect(screen.getByTestId('payable-fee')).toHaveTextContent('₹680');

    // Navigate via Link to My Appointments
    fireEvent.click(screen.getByRole('link', { name: /my appointments/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /my appointments/i })).toBeInTheDocument();
    });
  });

  it('lazy-loads DoctorPanel at /doctor', async () => {
    render(
      <MemoryRouter initialEntries={['/doctor']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /doctor panel/i })).toBeInTheDocument();
    });
  });
});
