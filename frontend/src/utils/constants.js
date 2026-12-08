export const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

export const VISIT_TYPES = {
  IN_PERSON: 'in-person',
  VIDEO: 'video',
};

export const APPOINTMENT_STATUS = {
  BOOKED: 'booked',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

export const STATUS_COLOR_MAP = {
  booked: {
    background: '#dbeafe',
    color: '#1e40af',
    border: '#93c5fd',
    label: 'Booked',
  },
  completed: {
    background: '#dcfce7',
    color: '#166534',
    border: '#86efac',
    label: 'Completed',
  },
  cancelled: {
    background: '#fee2e2',
    color: '#991b1b',
    border: '#fca5a5',
    label: 'Cancelled',
  },
};

export const DOCTORS = [
  {
    id: 'doc-1',
    name: 'Dr. Aarav Patel',
    specialty: 'General Physician',
    consultationFee: 500,
  },
  {
    id: 'doc-2',
    name: 'Dr. Meera Shah',
    specialty: 'Cardiology',
    consultationFee: 850,
  },
  {
    id: 'doc-3',
    name: 'Dr. Rohan Desai',
    specialty: 'Dermatology',
    consultationFee: 650,
  },
  {
    id: 'doc-4',
    name: 'Dr. Kavita Joshi',
    specialty: 'Pediatrics',
    consultationFee: 600,
  },
];
