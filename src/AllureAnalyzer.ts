import { ArchiveHandler } from './ArchiveHandler';
import { Parser } from './Parser';
import { ErrorAnalyzer } from './ErrorAnalyzer';
import { ReportGenerator } from './ReportGenerator';
import { NotificationService } from './NotificationService';
import { JiraService } from './JiraService';
import { AnalysisReport, AppConfig } from './types';

export class AllureAnalyzer {
  private archiveHandler: ArchiveHandler;
  private parser: Parser;
  private reportGenerator: ReportGenerator;
  private notificationService: NotificationService;
  private jiraService: JiraService;

  constructor(private config: AppConfig) {
    this.archiveHandler = new ArchiveHandler(config);
    this.parser = new Parser(config);
    this.reportGenerator = new ReportGenerator(config);
    this.notificationService = new NotificationService(config);
    this.jiraService = new JiraService(config);
  }

  async run(): Promise<void> {
    try {
      console.log('🚀 Starting Allure AI Analyzer\n');

      // 0. Download and extract archive if URL provided
      if (this.config.allureArchiveUrl) {
        await this.archiveHandler.downloadAndExtract();
      }

      // 1. Parse results
      const statistics = await this.parser.parseAllureResults();

      // 2. AI analysis
      const testResults = this.parser.getTestResults();
      const failures = this.parser.getFailures();

      console.log(`\n🔍 Found ${failures.length} failed tests out of ${testResults.length} total tests.`);

      const errorAnalyzer = new ErrorAnalyzer(this.config, testResults, failures);
      const analysis = await errorAnalyzer.analyzeFailuresWithAI();

      // 3. Generate reports
      const report: AnalysisReport = {
        timestamp: new Date().toISOString(),
        statistics,
        analysis,
        failures,
        groupedErrors: errorAnalyzer.groupSimilarErrors()
      };

      await this.reportGenerator.generateJSONReport(report);
      await this.reportGenerator.generateMarkdownReport(report, failures);

      // 4. Send notifications
      await this.notificationService.sendToSlack(report);
      await this.notificationService.sendToTelegram(report);

      // 5. Create Jira issues
      await this.jiraService.createIssues(report);

      console.log('\n✅ Analysis completed successfully!');

      // Output brief summary
      if (analysis) {
        console.log('\n📊 BRIEF SUMMARY:');
        console.log(analysis.summary);
        console.log('\nPROBLEM CATEGORIES:');
        (analysis.categories || []).forEach(cat => {
          console.log(`  - ${cat.name}: ${cat.count} (${cat.severity})`);
        });
      }
    } catch (err) {
      const error = err as Error;
      console.error('❌ Critical error:', error.message);
      process.exit(1);
    }
  }
}
