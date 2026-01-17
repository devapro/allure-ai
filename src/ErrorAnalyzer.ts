import axios from 'axios';
import {
  TestFailure,
  TestResult,
  ErrorGroup,
  AIAnalysis,
  IssueCategory,
  OpenAIRequest,
  OpenAIResponse,
  AppConfig
} from './types';

export class ErrorAnalyzer {
  constructor(
    private config: AppConfig,
    private testResults: TestResult[],
    private failures: TestFailure[]
  ) {}

  async analyzeFailuresWithAI(): Promise<AIAnalysis> {
    if (this.failures.length === 0) {
      console.log('✅ No failures to analyze!');
      return {
        summary: 'All tests passed successfully',
        issues: [],
        categories: [],
        generalRecommendations: []
      };
    }

    console.log('🤖 Analyzing failures with AI...');

    try {
      // Group similar errors
      const groupedErrors = this.groupSimilarErrors();

      // Build prompt for GPT
      const prompt = this.buildAnalysisPrompt(groupedErrors);

      // Request to OpenAI API
      const requestData: OpenAIRequest = {
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: `You are an experienced QA engineer and UI testing expert.
              Analyze test failures, find patterns, identify root causes.
              Provide specific recommendations for fixing issues.
              Respond in structured JSON format.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.3,
        response_format: { type: 'json_object' }
      };

      const response = await axios.post<OpenAIResponse>(
        'https://api.openai.com/v1/chat/completions',
        requestData,
        {
          headers: {
            Authorization: `Bearer ${this.config.openaiApiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const analysis = JSON.parse(response.data.choices[0].message.content);
      console.log('✅ Analysis completed');

      return analysis;
    } catch (err) {
      const error = err as Error;
      console.error('AI analysis error:', error.message);
      const groupedErrors = this.groupSimilarErrors();
      return this.generateFallbackAnalysis(groupedErrors);
    }
  }

  groupSimilarErrors(): ErrorGroup[] {
    const groups = new Map<string, ErrorGroup>();

    for (const failure of this.failures) {
      // Extract key part of error (without dynamic data)
      const errorKey = this.normalizeError(failure.error);

      if (!groups.has(errorKey)) {
        groups.set(errorKey, {
          errorPattern: errorKey,
          originalError: failure.error,
          count: 0,
          tests: [],
          avgDuration: 0
        });
      }

      const group = groups.get(errorKey)!;
      group.count++;
      group.tests.push(failure.name);
      group.avgDuration += failure.duration;
    }

    // Calculate average duration
    for (const [, group] of groups) {
      group.avgDuration = Math.round(group.avgDuration / group.count);
    }

    // Sort by number of failures
    return Array.from(groups.values()).sort((a, b) => b.count - a.count);
  }

  private normalizeError(error: string): string {
    return error
      .replace(/\d+/g, 'N') // numbers
      .replace(/[a-f0-9-]{36}/g, 'UUID') // UUID
      .replace(/0x[a-f0-9]+/g, '0xHEX') // hex
      .replace(/["'].*?["']/g, '"STRING"') // strings
      .replace(/line \d+/g, 'line N') // line numbers
      .slice(0, 200); // first 200 characters
  }

  private buildAnalysisPrompt(groupedErrors: ErrorGroup[]): string {
    return `
Analyze UI test results and provide recommendations.

STATISTICS:
- Total tests: ${this.testResults.length}
- Failed: ${this.failures.length}
- Passed: ${this.testResults.filter(t => t.status === 'passed').length}

GROUPED ERRORS:
${groupedErrors
  .map(
    (group, idx) => `
${idx + 1}. Pattern: ${group.errorPattern}
   Count: ${group.count} tests
   Tests: ${group.tests.slice(0, 3).join(', ')}${group.tests.length > 3 ? '...' : ''}
   Original error: ${group.originalError}
   Average duration: ${group.avgDuration}ms
`
  )
  .join('\n')}

TASK:
1. Identify main problem categories (API errors, UI timeouts, infrastructure, etc.)
2. For each error group:
   - Determine root cause
   - Assess severity (critical/high/medium/low)
   - Provide specific recommendations for fixing
   - Indicate if this is a flaky test
3. Provide general recommendations for test improvements

RESPONSE FORMAT (JSON):
{
  "summary": "brief summary",
  "categories": [
    {
      "name": "category name",
      "count": count,
      "severity": "critical|high|medium|low"
    }
  ],
  "issues": [
    {
      "group": group_number,
      "category": "category",
      "rootCause": "root cause",
      "severity": "level",
      "isFlaky": true/false,
      "recommendation": "recommendation",
      "affectedTests": ["test1", "test2"]
    }
  ],
  "generalRecommendations": ["recommendation 1", "recommendation 2"]
}
`;
  }

  private generateFallbackAnalysis(groupedErrors: ErrorGroup[]): AIAnalysis {
    return {
      summary: `Found ${this.failures.length} failures in ${groupedErrors.length} groups`,
      categories: this.categorizeErrors(groupedErrors),
      issues: groupedErrors.map((group, idx) => ({
        group: idx + 1,
        category: this.detectCategory(group.originalError),
        rootCause: group.errorPattern,
        severity: group.count > 5 ? 'high' : 'medium',
        isFlaky: group.avgDuration > 30000,
        recommendation: 'Manual analysis required',
        affectedTests: group.tests
      })),
      generalRecommendations: [
        'Check test environment stability',
        'Add retry for flaky tests',
        'Increase timeouts for slow operations'
      ]
    };
  }

  private detectCategory(error: string): string {
    const lowerError = error.toLowerCase();
    if (lowerError.includes('timeout')) return 'timeout';
    if (lowerError.includes('network') || lowerError.includes('fetch')) return 'network';
    if (lowerError.includes('element') || lowerError.includes('selector')) return 'locator';
    if (lowerError.includes('assert')) return 'assertion';
    if (lowerError.includes('permission')) return 'permissions';
    return 'other';
  }

  private categorizeErrors(groupedErrors: ErrorGroup[]): IssueCategory[] {
    const categories = new Map<string, IssueCategory>();

    for (const group of groupedErrors) {
      const category = this.detectCategory(group.originalError);
      if (!categories.has(category)) {
        categories.set(category, {
          name: category,
          count: 0,
          severity: 'medium'
        });
      }
      categories.get(category)!.count += group.count;
    }

    return Array.from(categories.values());
  }
}
