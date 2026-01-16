import fs from 'fs/promises';
import path from 'path';
import {
  AllureResult,
  AllureStep,
  AllureAttachment,
  TestResult,
  TestFailure,
  FailedStep,
  TestStatistics,
  AppConfig
} from './types';

export class Parser {
  private testResults: TestResult[] = [];
  private failures: TestFailure[] = [];

  constructor(private config: AppConfig) {}

  async parseAllureResults(): Promise<TestStatistics> {
    console.log('📊 Parsing Allure results...');

    try {
      const files = await fs.readdir(this.config.allureResultsPath);
      const resultFiles = files.filter(f => f.endsWith('-result.json'));

      for (const file of resultFiles) {
        const filePath = path.join(this.config.allureResultsPath, file);
        const content = await fs.readFile(filePath, 'utf8');
        const result: AllureResult = JSON.parse(content);

        this.testResults.push({
          uuid: result.uuid,
          name: result.name,
          fullName: result.fullName,
          status: result.status,
          statusDetails: result.statusDetails,
          time: {
            start: result.start,
            stop: result.stop,
            duration: result.stop - result.start
          },
          steps: result.steps || [],
          attachments: result.attachments || [],
          parameters: result.parameters || [],
          labels: result.labels || []
        });

        // Collect only failures
        if (result.status === 'failed' || result.status === 'broken') {
          this.failures.push({
            name: result.name,
            fullName: result.fullName,
            status: result.status,
            error: result.statusDetails?.message || 'Unknown error',
            trace: result.statusDetails?.trace || '',
            steps: this.extractFailedSteps(result.steps),
            screenshot: this.findScreenshot(result.attachments),
            duration: result.stop - result.start
          });
        }
      }

      console.log(`✅ Tests processed: ${this.testResults.length}`);
      console.log(`❌ Tests failed: ${this.failures.length}`);

      return {
        total: this.testResults.length,
        failed: this.failures.length,
        passed: this.testResults.filter(t => t.status === 'passed').length,
        skipped: this.testResults.filter(t => t.status === 'skipped').length,
        passRate: (
          (this.testResults.filter(t => t.status === 'passed').length /
            this.testResults.length) *
          100
        ).toFixed(2) + '%'
      };
    } catch (err) {
      const error = err as Error;
      console.error('Parsing error:', error.message);
      throw err;
    }
  }

  private extractFailedSteps(steps: AllureStep[] = []): FailedStep[] {
    const failedSteps: FailedStep[] = [];

    const findFailed = (stepList: AllureStep[]): void => {
      for (const step of stepList) {
        if (step.status === 'failed' || step.status === 'broken') {
          failedSteps.push({
            name: step.name,
            status: step.status,
            error: step.statusDetails?.message
          });
        }
        if (step.steps && step.steps.length > 0) {
          findFailed(step.steps);
        }
      }
    };

    findFailed(steps);
    return failedSteps;
  }

  private findScreenshot(attachments: AllureAttachment[] = []): string | null {
    const screenshot = attachments.find(a => a.type && a.type.includes('image'));
    return screenshot ? screenshot.source : null;
  }

  getTestResults(): TestResult[] {
    return this.testResults;
  }

  getFailures(): TestFailure[] {
    return this.failures;
  }
}
