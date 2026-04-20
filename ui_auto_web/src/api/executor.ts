import { api } from './client';

export async function startExecution(caseId: number, suiteId?: number) {
  const { data } = await api.post('/executor/start', { caseId, suiteId });
  return data as {
    executionId: string;
    reportId: number;
    agentResponse: unknown;
  };
}
