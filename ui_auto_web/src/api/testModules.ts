import { api } from './client';
import type { TestModule } from './types';

export async function fetchModules() {
  const { data } = await api.get<TestModule[]>('/test-modules');
  return data;
}

export async function createModule(name: string) {
  const { data } = await api.post<TestModule>('/test-modules', { name });
  return data;
}

export async function updateModule(id: number, name: string) {
  const { data } = await api.patch<TestModule>(`/test-modules/${id}`, { name });
  return data;
}

export async function deleteModule(id: number) {
  await api.delete(`/test-modules/${id}`);
}
