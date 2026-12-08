import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { useAuth } from '../context/AuthContext';
import { cancelAppointment, fetchAppointments } from '../services/clinicService';

export default function MyAppointmentsPage() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchAppointments({ patientEmail: user?.email });
      setAppointments(list);
    } catch (err) {
      setError(err?.message || 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleCancel = async (appointmentNo) => {
    try {
      await cancelAppointment(appointmentNo);
      setAppointments((prev) =>
        prev.map((item) =>
          item.appointmentNo === appointmentNo
            ? { ...item, status: 'cancelled' }
            : item
        )
      );
    } catch (err) {
      setError(err?.message || 'Failed to cancel appointment.');
    }
  };

  return (
    <section className="page">
      <div className="page__header">
        <div>
          <h1>My Appointments</h1>
          <p className="text-muted">
            Review upcoming bookings, video consultations, and appointment statuses.
          </p>
        </div>
        <Link to="/book" className="btn btn--primary">
          + Book New Appointment
        </Link>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card loading-state" role="status">
          Loading your appointments...
        </div>
      ) : appointments.length === 0 ? (
        <div className="card empty-state">
          <h2>No appointments found</h2>
          <p className="text-muted">You do not have any scheduled consultations yet.</p>
          <Link to="/book" className="btn btn--primary">
            Book an Appointment
          </Link>
        </div>
      ) : (
        <div className="cards-grid">
          {appointments.map((appt) => (
            <AppointmentCard
              key={appt.appointmentNo}
              appointmentNo={appt.appointmentNo}
              doctorName={appt.doctorName}
              date={appt.date}
              timeSlot={appt.timeSlot}
              visitType={appt.visitType}
              status={appt.status}
              fee={appt.fee}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </section>
  );
}
