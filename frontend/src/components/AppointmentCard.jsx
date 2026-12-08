import { APPOINTMENT_STATUS, STATUS_COLOR_MAP, VISIT_TYPES } from '../utils/constants';
import { formatDateDDMMYYYY } from '../utils/dateUtils';

const DEFAULT_STATUS_STYLE = {
  background: '#f1f5f9',
  color: '#334155',
  border: '#cbd5e1',
  label: 'Unknown',
};

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
}) {
  const normalizedStatus = String(status || '').toLowerCase();
  const normalizedVisitType = String(visitType || '').toLowerCase();

  const statusStyle = STATUS_COLOR_MAP[normalizedStatus] || {
    ...DEFAULT_STATUS_STYLE,
    label: status || DEFAULT_STATUS_STYLE.label,
  };

  const isVideo = normalizedVisitType === VISIT_TYPES.VIDEO;
  const isBooked = normalizedStatus === APPOINTMENT_STATUS.BOOKED;

  return (
    <article className="appointment-card" aria-label={`Appointment ${appointmentNo}`}>
      <div className="appointment-card__header">
        <div>
          <span className="appointment-card__number">#{appointmentNo}</span>
          <h3 className="appointment-card__doctor">{doctorName}</h3>
        </div>

        <div className="appointment-card__badges">
          {isVideo && <span className="badge badge--video">VIDEO</span>}
          <span
            className="badge badge--status"
            style={{
              backgroundColor: statusStyle.background,
              color: statusStyle.color,
              borderColor: statusStyle.border,
            }}
          >
            {statusStyle.label}
          </span>
        </div>
      </div>

      <dl className="appointment-card__details">
        <div className="appointment-card__detail-item">
          <dt>Date</dt>
          <dd>{formatDateDDMMYYYY(date)}</dd>
        </div>
        <div className="appointment-card__detail-item">
          <dt>Time Slot</dt>
          <dd>{timeSlot}</dd>
        </div>
        <div className="appointment-card__detail-item">
          <dt>Visit Type</dt>
          <dd>{isVideo ? 'Video Consultation' : 'In-Person Consultation'}</dd>
        </div>
        <div className="appointment-card__detail-item">
          <dt>Fee</dt>
          <dd>₹{fee}</dd>
        </div>
      </dl>

      {isBooked && typeof onCancel === 'function' && (
        <div className="appointment-card__actions">
          <button
            type="button"
            className="btn btn--danger-outline"
            onClick={() => onCancel(appointmentNo)}
          >
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}
