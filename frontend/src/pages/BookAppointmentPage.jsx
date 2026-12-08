import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { createAppointment, fetchDoctors } from '../services/clinicService';
import { ALLOWED_TIME_SLOTS, DOCTORS, VISIT_TYPES } from '../utils/constants';
import { getTodayISO } from '../utils/dateUtils';
import { calculatePayableFee } from '../utils/feeUtils';

export default function BookAppointmentPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState(DOCTORS);
  const [loadingDoctors, setLoadingDoctors] = useState(true);

  // Controlled form state
  const [doctor, setDoctor] = useState(DOCTORS[0].id);
  const [date, setDate] = useState(getTodayISO());
  const [timeSlot, setTimeSlot] = useState(ALLOWED_TIME_SLOTS[0]);
  const [visitType, setVisitType] = useState(VISIT_TYPES.IN_PERSON);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    let active = true;
    fetchDoctors()
      .then((list) => {
        if (!active || !list.length) return;
        setDoctors(list);
        setDoctor((current) =>
          list.some((d) => d.id === current) ? current : list[0].id
        );
      })
      .finally(() => {
        if (active) setLoadingDoctors(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Derived during render — never stored as separate state
  const selectedDoctor = doctors.find((item) => item.id === doctor) || doctors[0];
  const baseFee = selectedDoctor?.consultationFee ?? 0;
  const payableFee = calculatePayableFee(baseFee, visitType);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setConfirmation(null);

    if (!doctor || !date || !timeSlot || !visitType) {
      setError('Please complete all booking fields.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createAppointment({
        doctorId: doctor,
        date,
        timeSlot,
        visitType,
        user,
      });
      setConfirmation(created);
    } catch (err) {
      setError(err?.message || 'Failed to book appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page">
      <div className="page__header">
        <div>
          <h1>Book an Appointment</h1>
          <p className="text-muted">
            Select a specialist, date, morning slot, and consultation mode.
          </p>
        </div>
      </div>

      <div className="grid grid--two-col">
        <div className="card">
          {loadingDoctors ? (
            <p className="loading-state" role="status">
              Loading doctors...
            </p>
          ) : (
            <form className="form" onSubmit={handleSubmit}>
              {error && (
                <div className="alert alert--error" role="alert">
                  {error}
                </div>
              )}

              {confirmation && (
                <div className="alert alert--success" role="status">
                  <div>
                    <strong>Appointment {confirmation.appointmentNo} booked</strong> with{' '}
                    {confirmation.doctorName} at {confirmation.timeSlot}.
                  </div>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => navigate('/my-appointments')}
                  >
                    View My Appointments
                  </button>
                </div>
              )}

              <div className="form__group">
                <label htmlFor="booking-doctor" className="form__label">
                  Doctor
                </label>
                <select
                  id="booking-doctor"
                  name="doctor"
                  className="form__control"
                  value={doctor}
                  onChange={(e) => setDoctor(e.target.value)}
                >
                  {doctors.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — {item.specialty} (₹{item.consultationFee})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form__group">
                <label htmlFor="booking-date" className="form__label">
                  Appointment Date
                </label>
                <input
                  id="booking-date"
                  name="date"
                  type="date"
                  className="form__control"
                  min={getTodayISO()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="form__group">
                <label htmlFor="booking-time-slot" className="form__label">
                  Time Slot
                </label>
                <select
                  id="booking-time-slot"
                  name="timeSlot"
                  className="form__control"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                >
                  {ALLOWED_TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <fieldset className="form__group form__fieldset">
                <legend className="form__label">Visit Type</legend>
                <div className="radio-group">
                  <label className="radio-option">
                    <input
                      type="radio"
                      name="visitType"
                      value={VISIT_TYPES.IN_PERSON}
                      checked={visitType === VISIT_TYPES.IN_PERSON}
                      onChange={(e) => setVisitType(e.target.value)}
                    />
                    <span>In-Person (Standard Fee)</span>
                  </label>
                  <label className="radio-option">
                    <input
                      type="radio"
                      name="visitType"
                      value={VISIT_TYPES.VIDEO}
                      checked={visitType === VISIT_TYPES.VIDEO}
                      onChange={(e) => setVisitType(e.target.value)}
                    />
                    <span>Video Consultation (20% Off)</span>
                  </label>
                </div>
              </fieldset>

              <button
                type="submit"
                className="btn btn--primary btn--full"
                disabled={submitting}
              >
                {submitting ? 'Booking...' : 'Confirm Appointment'}
              </button>
            </form>
          )}
        </div>

        <aside className="card summary-card" aria-label="Consultation Summary">
          <h2>Fee Summary</h2>
          <dl className="summary-list">
            <div className="summary-list__row">
              <dt>Specialist</dt>
              <dd>{selectedDoctor?.name}</dd>
            </div>
            <div className="summary-list__row">
              <dt>Specialty</dt>
              <dd>{selectedDoctor?.specialty}</dd>
            </div>
            <div className="summary-list__row">
              <dt>Base Consultation Fee</dt>
              <dd>₹{baseFee}</dd>
            </div>
            <div className="summary-list__row">
              <dt>Visit Mode</dt>
              <dd>
                {visitType === VISIT_TYPES.VIDEO ? 'Video (80% rate)' : 'In-Person (100% rate)'}
              </dd>
            </div>
            <div className="summary-list__row summary-list__row--total">
              <dt>Payable Fee</dt>
              <dd data-testid="payable-fee">₹{payableFee}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  );
}
