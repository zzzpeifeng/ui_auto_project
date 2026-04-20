import { api } from './client';
import type { Report } from './types';

export async function fetchReports() {
  const { data } = await api.get<Report[]>('/reports');
  return data;
}

export async function fetchReport(id: number) {
  const { data } = await api.get<Report>(`/reports/${id}`);
  return data;
}

export async function deleteReport(id: number) {
  await api.delete(`/reports/${id}`);
}
