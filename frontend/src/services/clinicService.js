import { APPOINTMENT_STATUS, DOCTORS, VISIT_TYPES } from '../utils/constants';
import { calculatePayableFee } from '../utils/feeUtils';

const APPOINTMENTS_STORAGE_KEY = 'medislot_appointments';

const SEED_APPOINTMENTS = [
  {
    appointmentNo: 'MS-1001',
    doctorId: 'doc-1',
    doctorName: 'Dr. Aarav Patel',
    patientName: 'Nehang Pandya',
    patientEmail: 'patient@charusat.edu.in',
    date: '2026-12-10',
    timeSlot: '09:30',
    visitType: VISIT_TYPES.IN_PERSON,
    status: APPOINTMENT_STATUS.BOOKED,
    fee: 500,
  },
  {
    appointmentNo: 'MS-1002',
    doctorId: 'doc-2',
    doctorName: 'Dr. Meera Shah',
    patientName: 'Nehang Pandya',
    patientEmail: 'patient@charusat.edu.in',
    date: '2026-12-11',
    timeSlot: '11:00',
    visitType: VISIT_TYPES.VIDEO,
    status: APPOINTMENT_STATUS.BOOKED,
    fee: 680,
  },
  {
    appointmentNo: 'MS-1003',
    doctorId: 'doc-3',
    doctorName: 'Dr. Rohan Desai',
    patientName: 'Diya Mehta',
    patientEmail: 'diya@charusat.edu.in',
    date: '2026-12-05',
    timeSlot: '10:00',
    visitType: VISIT_TYPES.IN_PERSON,
    status: APPOINTMENT_STATUS.COMPLETED,
    fee: 650,
  },
];

function readStoredAppointments() {
  try {
    const raw = localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(APPOINTMENTS_STORAGE_KEY, JSON.stringify(SEED_APPOINTMENTS));
      return [...SEED_APPOINTMENTS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...SEED_APPOINTMENTS];
  } catch {
    return [...SEED_APPOINTMENTS];
  }
}

function writeStoredAppointments(appointments) {
  try {
    localStorage.setItem(APPOINTMENTS_STORAGE_KEY, JSON.stringify(appointments));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export async function fetchDoctors() {
  return [...DOCTORS];
}

export async function fetchAppointments({ patientEmail } = {}) {
  const all = readStoredAppointments();
  if (!patientEmail) return all;
  return all.filter(
    (item) => item.patientEmail?.toLowerCase() === patientEmail.toLowerCase()
  );
}

export async function createAppointment({ doctorId, date, timeSlot, visitType, user }) {
  const doctor = DOCTORS.find((doc) => doc.id === doctorId || doc.name === doctorId);
  if (!doctor) {
    throw new Error('Please select a valid doctor.');
  }

  const existing = readStoredAppointments();
  const slotTaken = existing.some(
    (item) =>
      item.doctorId === doctor.id &&
      item.date === date &&
      item.timeSlot === timeSlot &&
      item.status === APPOINTMENT_STATUS.BOOKED
  );

  if (slotTaken) {
    throw new Error('This time slot is already booked for the selected doctor.');
  }

  const nextNumber = 1001 + existing.length;
  const newAppointment = {
    appointmentNo: `MS-${nextNumber}`,
    doctorId: doctor.id,
    doctorName: doctor.name,
    patientName: user?.name || 'Patient',
    patientEmail: user?.email || 'patient@charusat.edu.in',
    date,
    timeSlot,
    visitType,
    status: APPOINTMENT_STATUS.BOOKED,
    fee: calculatePayableFee(doctor.consultationFee, visitType),
  };

  const updated = [newAppointment, ...existing];
  writeStoredAppointments(updated);
  return newAppointment;
}

export async function cancelAppointment(appointmentNo) {
  const existing = readStoredAppointments();
  const updated = existing.map((item) =>
    item.appointmentNo === appointmentNo
      ? { ...item, status: APPOINTMENT_STATUS.CANCELLED }
      : item
  );
  writeStoredAppointments(updated);
  return updated.find((item) => item.appointmentNo === appointmentNo) || null;
}

export async function updateAppointmentStatus(appointmentNo, status) {
  const existing = readStoredAppointments();
  const updated = existing.map((item) =>
    item.appointmentNo === appointmentNo ? { ...item, status } : item
  );
  writeStoredAppointments(updated);
  return updated.find((item) => item.appointmentNo === appointmentNo) || null;
}
