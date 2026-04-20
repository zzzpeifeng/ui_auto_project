import { api } from './client';
import type { TestSuite } from './types';

export async function fetchSuites(moduleId?: number) {
  const { data } = await api.get<TestSuite[]>('/test-suites', {
    params: moduleId != null ? { moduleId } : {},
  });
  return data;
}

export async function fetchSuite(id: number) {
  const { data } = await api.get<TestSuite>(`/test-suites/${id}`);
  return data;
}

export async function createSuite(payload: { name: string; moduleId: number }) {
  const { data } = await api.post<TestSuite>('/test-suites', payload);
  return data;
}

export async function updateSuite(
  id: number,
  payload: { name?: string; moduleId?: number },
) {
  const { data } = await api.patch<TestSuite>(`/test-suites/${id}`, payload);
  return data;
}

export async function setSuiteCases(suiteId: number, caseIds: number[]) {
  const { data } = await api.put<TestSuite>(`/test-suites/${suiteId}/cases`, {
    caseIds,
  });
  return data;
}

export async function deleteSuite(id: number) {
  await api.delete(`/test-suites/${id}`);
}
