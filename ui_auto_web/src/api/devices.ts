import { api } from './client';
import type { Device } from './types';

export async function fetchDevices() {
  const { data } = await api.get<Device[]>('/devices');
  return data;
}

export async function createDevice(payload: {
  serialNo: string;
  alias: string;
  status?: string;
}) {
  const { data } = await api.post<Device>('/devices', payload);
  return data;
}

export async function updateDevice(
  id: number,
  payload: { serialNo?: string; alias?: string; status?: string },
) {
  const { data } = await api.patch<Device>(`/devices/${id}`, payload);
  return data;
}

export async function deleteDevice(id: number) {
  await api.delete(`/devices/${id}`);
}
