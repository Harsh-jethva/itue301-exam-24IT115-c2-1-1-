import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { cancelAppointment, fetchMyAppointments } from '../services/clinicService';
import { APPOINTMENT_STATUS } from '../utils/constants';

function toISODateOnly(dateValue) {
  if (!dateValue) return '';
  if (typeof dateValue === 'string') {
    return dateValue.slice(0, 10);
  }
  const parsed = new Date(dateValue);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
}

export default function MyAppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Filter controls
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('all');

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchMyAppointments();
      setAppointments(list);
    } catch (err) {
      setError(err?.message || 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const doctorOptions = useMemo(() => {
    const map = new Map();
    appointments.forEach((appt) => {
      if (appt.doctorId && appt.doctorName) {
        map.set(String(appt.doctorId), appt.doctorName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [appointments]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((appt) => {
      if (statusFilter !== 'all' && appt.status !== statusFilter) {
        return false;
      }
      if (dateFilter && toISODateOnly(appt.date) !== dateFilter) {
        return false;
      }
      if (doctorFilter !== 'all' && String(appt.doctorId) !== doctorFilter) {
        return false;
      }
      return true;
    });
  }, [appointments, statusFilter, dateFilter, doctorFilter]);

  const handleCancel = async (appointmentNo) => {
    setError('');
    setSuccessMessage('');

    const target = appointments.find((item) => item.appointmentNo === appointmentNo);
    if (!target) return;

    if (target.status !== APPOINTMENT_STATUS.BOOKED) {
      setError(`Cannot cancel an appointment with status "${target.status}".`);
      return;
    }

    try {
      const targetId = target._id || target.id || target.appointmentNo;
      await cancelAppointment(targetId);
      setAppointments((prev) =>
        prev.map((item) =>
          item.appointmentNo === appointmentNo
            ? { ...item, status: APPOINTMENT_STATUS.CANCELLED }
            : item
        )
      );
      setSuccessMessage(`Appointment ${appointmentNo} cancelled.`);
    } catch (err) {
      setError(err?.message || 'Failed to cancel appointment.');
    }
  };

  const resetFilters = () => {
    setStatusFilter('all');
    setDateFilter('');
    setDoctorFilter('all');
  };

  return (
    <section className="page">
      <div className="page__header">
        <div>
          <h1>My Appointments</h1>
          <p className="text-muted">
            Review upcoming bookings, filter by status, date, or doctor, and manage cancellations.
          </p>
        </div>
        <Link to="/book" className="btn btn--primary">
          + Book New Appointment
        </Link>
      </div>

      {!loading && appointments.length > 0 && (
        <div className="card filters-grid" aria-label="Appointment Filters">
          <div className="form__group">
            <label htmlFor="filter-status" className="form__label">
              Status
            </label>
            <select
              id="filter-status"
              className="form__control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value={APPOINTMENT_STATUS.BOOKED}>Booked</option>
              <option value={APPOINTMENT_STATUS.CHECKED_IN}>Checked-In</option>
              <option value={APPOINTMENT_STATUS.IN_CONSULTATION}>In Consultation</option>
              <option value={APPOINTMENT_STATUS.COMPLETED}>Completed</option>
              <option value={APPOINTMENT_STATUS.CANCELLED}>Cancelled</option>
            </select>
          </div>

          <div className="form__group">
            <label htmlFor="filter-date" className="form__label">
              Date
            </label>
            <input
              id="filter-date"
              type="date"
              className="form__control"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>

          <div className="form__group">
            <label htmlFor="filter-doctor" className="form__label">
              Doctor
            </label>
            <select
              id="filter-doctor"
              className="form__control"
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
            >
              <option value="all">All Doctors</option>
              {doctorOptions.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}
                </option>
              ))}
            </select>
          </div>

          <div className="filters-grid__actions">
            <button type="button" className="btn btn--secondary btn--sm" onClick={resetFilters}>
              Clear Filters
            </button>
          </div>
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
      ) : filteredAppointments.length === 0 ? (
        <div className="card empty-state">
          <h2>No matching appointments</h2>
          <p className="text-muted">Try adjusting or clearing your filters.</p>
          <button type="button" className="btn btn--secondary" onClick={resetFilters}>
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="cards-grid">
          {filteredAppointments.map((appt) => (
            <AppointmentCard
              key={appt._id || appt.id || appt.appointmentNo}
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
