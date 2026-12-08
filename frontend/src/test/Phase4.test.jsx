import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('MediSlot Phase 4 — Frontend-Backend Integration, Filters & Session Handling', () => {
  it('filters appointments by status, date, and doctor, and cancels via backend API', async () => {
    const mockAppointments = [
      {
        _id: 'appt-1',
        appointmentNo: 'MS-9001',
        doctorId: { _id: 'doc-1', name: 'Dr. Aarav Patel', specialization: 'General Physician' },
        date: '2026-12-20T00:00:00.000Z',
        timeSlot: '09:30',
        visitType: 'in-person',
        status: 'booked',
        fee: 500,
      },
      {
        _id: 'appt-2',
        appointmentNo: 'MS-9002',
        doctorId: { _id: 'doc-2', name: 'Dr. Meera Shah', specialization: 'Cardiology' },
        date: '2026-12-21T00:00:00.000Z',
        timeSlot: '11:00',
        visitType: 'video',
        status: 'completed',
        fee: 680,
      },
    ];

    globalThis.fetch = vi.fn(async (url, opts) => {
      const target = String(url);
      if (target.endsWith('/auth/login')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              token: 'jwt-valid-token',
              user: { id: 'u1', name: 'Nehang', email: 'nehang@charusat.edu.in', role: 'patient' },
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
            data: [
              { _id: 'doc-1', name: 'Dr. Aarav Patel', specialization: 'General Physician', consultationFee: 500, isAvailable: true },
            ],
          }),
        };
      }
      if (target.endsWith('/appointments/my')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: mockAppointments }),
        };
      }
      if (target.endsWith('/appointments/appt-1/cancel') && opts?.method === 'PATCH') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { ...mockAppointments[0], status: 'cancelled' },
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) };
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'nehang@charusat.edu.in' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /book an appointment/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('link', { name: /my appointments/i }));

    await waitFor(() => {
      expect(screen.getByText('#MS-9001')).toBeInTheDocument();
      expect(screen.getByText('#MS-9002')).toBeInTheDocument();
    });

    // Filter by status = completed
    fireEvent.change(screen.getByLabelText(/status/i), { target: { value: 'completed' } });
    expect(screen.queryByText('#MS-9001')).not.toBeInTheDocument();
    expect(screen.getByText('#MS-9002')).toBeInTheDocument();

    // Reset filters, then filter by doctor
    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    fireEvent.change(screen.getByLabelText(/doctor/i), { target: { value: 'doc-1' } });
    expect(screen.getByText('#MS-9001')).toBeInTheDocument();
    expect(screen.queryByText('#MS-9002')).not.toBeInTheDocument();

    // Cancel booked appointment via backend API
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.getByText(/Appointment MS-9001 cancelled/i)).toBeInTheDocument();
    });
  });

  it('clears session and redirects to / when backend returns 401 on protected request', async () => {
    localStorage.setItem(
      'medislot_auth',
      JSON.stringify({
        token: 'expired-token',
        role: 'patient',
        user: { id: 'u1', name: 'Nehang', email: 'nehang@charusat.edu.in', role: 'patient' },
      })
    );

    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => ({ success: false, message: 'Token has expired.' }),
    }));

    render(
      <MemoryRouter initialEntries={['/my-appointments']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /sign in to medislot/i })).toBeInTheDocument();
      expect(screen.getByText(/token has expired/i)).toBeInTheDocument();
    });
  });
});
