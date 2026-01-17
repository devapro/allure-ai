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
      const testCasesPath = path.join(this.config.allureResultsPath, 'data', 'test-cases');

      // Check if data/test-cases directory exists
      try {
        await fs.access(testCasesPath);
      } catch {
        throw new Error(
          `Allure report data not found at ${testCasesPath}. ` +
          `Please ensure you're pointing to an Allure report directory (with data/test-cases/ subdirectory).`
        );
      }

      const files = await fs.readdir(testCasesPath);
      const jsonFiles = files.filter(f => f.endsWith('.json'));

      if (jsonFiles.length === 0) {
        throw new Error(`No test case files found in ${testCasesPath}`);
      }

      console.log(`Found ${jsonFiles.length} test case files`);

      for (const file of jsonFiles) {
        const filePath = path.join(testCasesPath, file);
        const content = await fs.readFile(filePath, 'utf8');
        const result: AllureResult = JSON.parse(content);

        // Build test result
        this.testResults.push({
          uuid: result.uid,
          name: result.name,
          fullName: result.fullName,
          status: result.status,
          statusMessage: result.statusMessage,
          statusTrace: result.statusTrace,
          time: result.time,
          steps: result.testStage?.steps || [],
          attachments: result.testStage?.attachments || [],
          parameters: result.parameters || [],
          labels: result.labels || [],
          links: result.links || [],
          flaky: result.flaky,
          retriesCount: result.retriesCount
        });

        // Collect failures
        if (result.status === 'failed' || result.status === 'broken') {
          this.failures.push({
            name: result.name,
            fullName: result.fullName,
            status: result.status,
            error: result.statusMessage || result.testStage?.statusMessage || 'Unknown error',
            trace: result.statusTrace || result.testStage?.statusTrace || '',
            steps: this.extractFailedSteps(result.testStage?.steps || []),
            screenshot: this.findScreenshot(result.testStage?.attachments || []),
            duration: result.time.duration,
            links: result.links || []
          });
        }
      }

      console.log(`✅ Tests processed: ${this.testResults.length}`);
      console.log(`❌ Tests failed: ${this.failures.length}`);

      const passed = this.testResults.filter(t => t.status === 'passed').length;
      const failed = this.failures.length;
      const skipped = this.testResults.filter(t => t.status === 'skipped').length;
      const total = this.testResults.length;

      return {
        total,
        passed,
        failed,
        skipped,
        passRate: total > 0 ? ((passed / total) * 100).toFixed(2) + '%' : '0%'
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
            error: undefined // Allure report format doesn't have error message in step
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
    const screenshot = attachments.find(
      a => a.type && a.type.includes('image') && a.name.toLowerCase().includes('failure')
    );

    // If no failure screenshot, just find any screenshot
    if (!screenshot) {
      const anyScreenshot = attachments.find(a => a.type && a.type.includes('image'));
      return anyScreenshot ? anyScreenshot.source : null;
    }

    return screenshot ? screenshot.source : null;
  }

  getTestResults(): TestResult[] {
    return this.testResults;
  }

  getFailures(): TestFailure[] {
    return this.failures;
  }
}
