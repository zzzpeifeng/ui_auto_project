export interface TestModule {
  id: number;
  name: string;
  createdAt: string;
}

export interface TestSuite {
  id: number;
  name: string;
  moduleId: number;
  module?: Pick<TestModule, 'id' | 'name'>;
  cases?: TestCase[];
}

export interface TestStep {
  id: number;
  caseId: number;
  promptText: string;
  targetDevice: string;
  stepType: 'ACTION' | 'ASSERT';
  order: number;
}

export interface TestCase {
  id: number;
  name: string;
  description: string | null;
  steps?: TestStep[];
  suites?: { id: number; name: string }[];
}

export interface Device {
  id: number;
  serialNo: string;
  alias: string;
  status: string;
  lastSeen: string | null;
}

export interface Report {
  id: number;
  caseId: number;
  suiteId: number | null;
  status: string;
  logData: Record<string, unknown> | null;
  testCase?: { id: number; name: string };
  suite?: { id: number; name: string } | null;
  createdAt?: string;
  updatedAt?: string;
}
