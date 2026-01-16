// Allure test result types
export interface AllureStep {
  name: string;
  status: string;
  statusDetails?: {
    message?: string;
  };
  steps?: AllureStep[];
}

export interface AllureAttachment {
  name: string;
  source: string;
  type: string;
}

export interface AllureLabel {
  name: string;
  value: string;
}

export interface AllureParameter {
  name: string;
  value: string;
}

export interface AllureStatusDetails {
  message?: string;
  trace?: string;
}

export interface AllureResult {
  uuid: string;
  name: string;
  fullName: string;
  status: 'passed' | 'failed' | 'broken' | 'skipped';
  statusDetails?: AllureStatusDetails;
  start: number;
  stop: number;
  steps?: AllureStep[];
  attachments?: AllureAttachment[];
  parameters?: AllureParameter[];
  labels?: AllureLabel[];
}

// Test result types
export interface TestResult {
  uuid: string;
  name: string;
  fullName: string;
  status: string;
  statusDetails?: AllureStatusDetails;
  time: {
    start: number;
    stop: number;
    duration: number;
  };
  steps: AllureStep[];
  attachments: AllureAttachment[];
  parameters: AllureParameter[];
  labels: AllureLabel[];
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
