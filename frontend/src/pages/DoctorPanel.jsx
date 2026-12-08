import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  fetchDoctors,
  updateAppointmentStatus,
  updateDoctorAvailability,
} from '../services/clinicService';
import { APPOINTMENT_STATUS } from '../utils/constants';

export default function DoctorPanel() {
  const { role } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Status update form state (for doctor role)
  const [appointmentId, setAppointmentId] = useState('');
  const [nextStatus, setNextStatus] = useState(APPOINTMENT_STATUS.CHECKED_IN);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchDoctors();
      setDoctors(list);
    } catch (err) {
      setError(err?.message || 'Unable to load doctor directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const handleToggleAvailability = async (doctor) => {
    setError('');
    setFeedback('');
    const docId = doctor.id || doctor._id;
    try {
      const updated = await updateDoctorAvailability(docId, {
        isAvailable: !doctor.isAvailable,
      });
      setDoctors((prev) =>
        prev.map((item) => ((item.id || item._id) === docId ? updated : item))
      );
      setFeedback(`${updated.name} marked as ${updated.isAvailable ? 'Available' : 'Unavailable'}.`);
    } catch (err) {
      setError(err?.message || 'Unable to update doctor availability.');
    }
  };

  const handleStatusSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setFeedback('');

    if (!appointmentId.trim()) {
      setError('Appointment ObjectId is required.');
      return;
    }

    setUpdatingStatus(true);
    try {
      const updated = await updateAppointmentStatus(appointmentId.trim(), nextStatus);
      setFeedback(`Appointment ${updated.appointmentNo} updated to "${updated.status}".`);
      setAppointmentId('');
    } catch (err) {
      setError(err?.message || 'Failed to update appointment status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <section className="page">
      <div className="page__header">
        <div>
          <h1>Doctor Panel</h1>
          <p className="text-muted">
            Clinic specialist availability and consultation status progression.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="alert alert--success" role="status">
          {feedback}
        </div>
      )}

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      {role === 'doctor' && (
        <div className="card">
          <h2>Advance Appointment Status</h2>
          <p className="text-muted">
            Allowed forward flow: booked → checked-in → in-consultation → completed.
          </p>
          <form className="form" onSubmit={handleStatusSubmit}>
            <div className="filters-grid">
              <div className="form__group">
                <label htmlFor="status-appointment-id" className="form__label">
                  Appointment ID
                </label>
                <input
                  id="status-appointment-id"
                  type="text"
                  className="form__control"
                  value={appointmentId}
                  onChange={(e) => setAppointmentId(e.target.value)}
                  placeholder="24-char MongoDB ObjectId"
                />
              </div>

              <div className="form__group">
                <label htmlFor="status-next" className="form__label">
                  Next Status
                </label>
                <select
                  id="status-next"
                  className="form__control"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                >
                  <option value={APPOINTMENT_STATUS.CHECKED_IN}>Checked-In</option>
                  <option value={APPOINTMENT_STATUS.IN_CONSULTATION}>In Consultation</option>
                  <option value={APPOINTMENT_STATUS.COMPLETED}>Completed</option>
                </select>
              </div>

              <div className="filters-grid__actions">
                <button type="submit" className="btn btn--primary" disabled={updatingStatus}>
                  {updatingStatus ? 'Updating...' : 'Update Status'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="card loading-state" role="status">
          Loading clinic doctors...
        </div>
      ) : doctors.length === 0 ? (
        <div className="card empty-state">
          <h2>No doctors registered</h2>
          <p className="text-muted">Seed doctor records to display clinic specialists.</p>
        </div>
      ) : (
        <div className="cards-grid">
          {doctors.map((doc) => {
            const docId = doc.id || doc._id;
            return (
              <article key={docId} className="appointment-card">
                <div className="appointment-card__header">
                  <div>
                    <span className="appointment-card__number">{doc.specialization}</span>
                    <h3 className="appointment-card__doctor">{doc.name}</h3>
                  </div>
                  <span
                    className="badge"
                    style={
                      doc.isAvailable
                        ? { backgroundColor: '#dcfce7', color: '#166534', borderColor: '#86efac' }
                        : { backgroundColor: '#fee2e2', color: '#991b1b', borderColor: '#fca5a5' }
                    }
                  >
                    {doc.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                </div>

                <dl className="appointment-card__details">
                  <div className="appointment-card__detail-item">
                    <dt>Consultation Fee</dt>
                    <dd>₹{doc.consultationFee}</dd>
                  </div>
                  <div className="appointment-card__detail-item">
                    <dt>Video Fee (80%)</dt>
                    <dd>₹{Math.round(doc.consultationFee * 0.8)}</dd>
                  </div>
                </dl>

                {(role === 'doctor' || role === 'admin') && (
                  <div className="appointment-card__actions">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => handleToggleAvailability(doc)}
                    >
                      {doc.isAvailable ? 'Set Unavailable' : 'Set Available'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
