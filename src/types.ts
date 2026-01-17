// Allure Report test case types (from data/test-cases/*.json)
export interface AllureTime {
  start: number;
  stop: number;
  duration: number;
}

export interface AllureAttachment {
  uid: string;
  name: string;
  source: string;
  type: string;
  size?: number;
}

export interface AllureStep {
  name: string;
  time: AllureTime;
  status: string;
  steps: AllureStep[];
  attachments: AllureAttachment[];
  parameters: any[];
  shouldDisplayMessage?: boolean;
  stepsCount?: number;
  attachmentsCount?: number;
  hasContent?: boolean;
  attachmentStep?: boolean;
}

export interface AllureTestStage {
  status: string;
  statusMessage?: string;
  statusTrace?: string;
  steps: AllureStep[];
  attachments: AllureAttachment[];
  parameters: any[];
  shouldDisplayMessage?: boolean;
  stepsCount?: number;
  attachmentsCount?: number;
  hasContent?: boolean;
  attachmentStep?: boolean;
}

export interface AllureLabel {
  name: string;
  value: string;
}

export interface AllureLink {
  name: string;
  url: string;
  type: string;
}

export interface AllureRetry {
  uid: string;
  status: string;
  statusDetails: string;
  time: AllureTime;
}

export interface AllureResult {
  uid: string;
  name: string;
  fullName: string;
  historyId?: string;
  time: AllureTime;
  status: 'passed' | 'failed' | 'broken' | 'skipped';
  statusMessage?: string;
  statusTrace?: string;
  flaky: boolean;
  newFailed: boolean;
  newBroken: boolean;
  newPassed: boolean;
  retriesCount: number;
  retriesStatusChange: boolean;
  beforeStages: any[];
  testStage: AllureTestStage;
  afterStages: any[];
  labels: AllureLabel[];
  parameters: any[];
  links: AllureLink[];
  hidden: boolean;
  retry: boolean;
  extra?: {
    severity?: string;
    retries?: AllureRetry[];
    categories?: any[];
    tags?: string[];
  };
  source: string;
  parameterValues: any[];
}

// Test result types
export interface TestResult {
  uuid: string;
  name: string;
  fullName: string;
  status: string;
  statusMessage?: string;
  statusTrace?: string;
  time: AllureTime;
  steps: AllureStep[];
  attachments: AllureAttachment[];
  parameters: any[];
  labels: AllureLabel[];
  links: AllureLink[];
  flaky: boolean;
  retriesCount: number;
}

export interface FailedStep {
  name: string;
  status: string;
  error?: string;
}

export interface TestFailure {
  name: string;
  fullName: string;
  status: string;
  error: string;
  trace: string;
  steps: FailedStep[];
  screenshot: string | null;
  duration: number;
  links: AllureLink[];
}

// Error grouping types
export interface ErrorGroup {
  errorPattern: string;
  originalError: string;
  count: number;
  tests: string[];
  avgDuration: number;
}

// AI Analysis types
export interface IssueCategory {
  name: string;
  count: number;
  severity: 'critical' | 'high' | 'medium' | 'low';
}

export interface Issue {
  group?: number;
  category: string;
  rootCause: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  isFlaky: boolean;
  recommendation: string;
  affectedTests: string[];
}

export interface AIAnalysis {
  summary: string;
  categories: IssueCategory[];
  issues: Issue[];
  generalRecommendations: string[];
}

// Report types
export interface TestStatistics {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  passRate: string;
}

export interface AnalysisReport {
  timestamp: string;
  statistics: TestStatistics;
  analysis: AIAnalysis;
  failures: TestFailure[];
  groupedErrors: ErrorGroup[];
}

// Configuration types
export interface AppConfig {
  allureResultsPath: string;
  allureArchiveUrl?: string;
  openaiApiKey?: string;
  slackWebhook?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  jiraUrl?: string;
  jiraToken?: string;
  jiraProjectKey: string;
  outputPath: string;
  outputMarkdownPath: string;
  tempDir: string;
}

// OpenAI API types
export interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface OpenAIRequest {
  model: string;
  messages: OpenAIMessage[];
  temperature: number;
  response_format?: { type: string };
}

export interface OpenAIResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
}
