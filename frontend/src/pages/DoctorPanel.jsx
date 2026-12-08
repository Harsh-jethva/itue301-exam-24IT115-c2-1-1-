import { useCallback, useEffect, useState } from 'react';
import AppointmentCard from '../components/AppointmentCard';
import {
  cancelAppointment,
  fetchAppointments,
  updateAppointmentStatus,
} from '../services/clinicService';
import { APPOINTMENT_STATUS, DOCTORS } from '../utils/constants';

export default function DoctorPanel() {
  const [appointments, setAppointments] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchAppointments();
      setAppointments(list);
    } catch (err) {
      setError(err?.message || 'Unable to load clinic schedule.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const handleCancel = async (appointmentNo) => {
    await cancelAppointment(appointmentNo);
    setAppointments((prev) =>
      prev.map((item) =>
        item.appointmentNo === appointmentNo
          ? { ...item, status: APPOINTMENT_STATUS.CANCELLED }
          : item
      )
    );
  };

  const handleComplete = async (appointmentNo) => {
    await updateAppointmentStatus(appointmentNo, APPOINTMENT_STATUS.COMPLETED);
    setAppointments((prev) =>
      prev.map((item) =>
        item.appointmentNo === appointmentNo
          ? { ...item, status: APPOINTMENT_STATUS.COMPLETED }
          : item
      )
    );
  };

  const filteredAppointments =
    selectedDoctor === 'all'
      ? appointments
      : appointments.filter((item) => item.doctorId === selectedDoctor);

  return (
    <section className="page">
      <div className="page__header">
        <div>
          <h1>Doctor Panel</h1>
          <p className="text-muted">
            Manage daily clinic consultations and update appointment completion status.
          </p>
        </div>

        <div className="filter-bar">
          <label htmlFor="doctor-filter" className="form__label">
            Filter by Doctor
          </label>
          <select
            id="doctor-filter"
            className="form__control"
            value={selectedDoctor}
            onChange={(e) => setSelectedDoctor(e.target.value)}
          >
            <option value="all">All Doctors</option>
            {DOCTORS.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card loading-state" role="status">
          Loading doctor schedule...
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="card empty-state">
          <h2>No scheduled appointments</h2>
          <p className="text-muted">No consultations match the selected doctor filter.</p>
        </div>
      ) : (
        <div className="cards-grid">
          {filteredAppointments.map((appt) => (
            <div key={appt.appointmentNo} className="doctor-slot-item">
              <AppointmentCard
                appointmentNo={appt.appointmentNo}
                doctorName={`${appt.doctorName} — ${appt.patientName || 'Patient'}`}
                date={appt.date}
                timeSlot={appt.timeSlot}
                visitType={appt.visitType}
                status={appt.status}
                fee={appt.fee}
                onCancel={handleCancel}
              />
              {appt.status === APPOINTMENT_STATUS.BOOKED && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm doctor-slot-item__complete"
                  onClick={() => handleComplete(appt.appointmentNo)}
                >
                  Mark Completed
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
