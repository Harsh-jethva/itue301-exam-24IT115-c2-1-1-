import { apiRequest } from './apiClient';

function normalizeAppointment(item) {
  const doctorObj =
    item.doctorId && typeof item.doctorId === 'object' ? item.doctorId : null;

  return {
    ...item,
    id: item._id || item.id,
    doctorId: doctorObj ? doctorObj._id || doctorObj.id : item.doctorId,
    doctorName: doctorObj?.name || item.doctorName || 'Doctor',
    doctorSpecialization: doctorObj?.specialization || item.specialization || '',
  };
}

export async function loginUser({ email, password }) {
  const response = await apiRequest('/auth/login', {
    method: 'POST',
    auth: false,
    body: JSON.stringify({ email, password }),
  });
  return response.data;
}

export async function registerPatient({ name, email, password, phone }) {
  const response = await apiRequest('/auth/register', {
    method: 'POST',
    auth: false,
    body: JSON.stringify({ name, email, password, phone }),
  });
  return response.data;
}

export async function fetchDoctors() {
  const response = await apiRequest('/doctors', {
    method: 'GET',
    auth: false,
  });
  return Array.isArray(response?.data) ? response.data : [];
}

export async function updateDoctorAvailability(doctorId, updates) {
  const response = await apiRequest(`/doctors/${doctorId}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  return response.data;
}

export async function fetchMyAppointments() {
  const response = await apiRequest('/appointments/my', {
    method: 'GET',
  });
  const list = Array.isArray(response?.data) ? response.data : [];
  return list.map(normalizeAppointment);
}

export async function createAppointment({ doctorId, date, timeSlot, visitType }) {
  const response = await apiRequest('/appointments', {
    method: 'POST',
    body: JSON.stringify({ doctorId, date, timeSlot, visitType }),
  });
  return normalizeAppointment(response.data);
}

export async function cancelAppointment(appointmentId) {
  const response = await apiRequest(`/appointments/${appointmentId}/cancel`, {
    method: 'PATCH',
  });
  return normalizeAppointment(response.data);
}

export async function updateAppointmentStatus(appointmentId, status) {
  const response = await apiRequest(`/appointments/${appointmentId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return normalizeAppointment(response.data);
}
