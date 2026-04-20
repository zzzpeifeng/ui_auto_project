import { api } from './client';
import type { TestCase, TestStep } from './types';

export type StepInput = {
  promptText: string;
  targetDevice: string;
  stepType: 'ACTION' | 'ASSERT';
};

export async function fetchCases(suiteId?: number) {
  const { data } = await api.get<TestCase[]>('/test-cases', {
    params: suiteId != null ? { suiteId } : {},
  });
  return data;
}

export async function fetchCase(id: number) {
  const { data } = await api.get<TestCase>(`/test-cases/${id}`);
  return data;
}

export async function createCase(payload: {
  name: string;
  description?: string;
  suiteIds?: number[];
  steps?: StepInput[];
}) {
  const { data } = await api.post<TestCase>('/test-cases', payload);
  return data;
}

export async function updateCase(
  id: number,
  payload: {
    name?: string;
    description?: string | null;
    suiteIds?: number[];
    steps?: StepInput[];
  },
) {
  const { data } = await api.patch<TestCase>(`/test-cases/${id}`, payload);
  return data;
}

export async function deleteCase(id: number) {
  await api.delete(`/test-cases/${id}`);
}

export function stepsToInputs(steps: TestStep[]): StepInput[] {
  return steps.map((s) => ({
    promptText: s.promptText,
    targetDevice: s.targetDevice,
    stepType: s.stepType,
  }));
}
