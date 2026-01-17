import fs from 'fs/promises';
import path from 'path';
import { AnalysisReport, TestFailure, AppConfig } from './types';

export class ReportGenerator {
  constructor(private config: AppConfig) {}

  async generateJSONReport(report: AnalysisReport): Promise<void> {
    console.log('📝 Generating report...');

    // Create results directory if it doesn't exist
    const outputDir = path.dirname(this.config.outputPath);
    await fs.mkdir(outputDir, { recursive: true });

    await fs.writeFile(this.config.outputPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(`✅ Report saved: ${this.config.outputPath}`);
  }

  async generateMarkdownReport(
    report: AnalysisReport,
    failures: TestFailure[]
  ): Promise<void> {
    console.log('📝 Generating Markdown report...');

    try {
      // Create results directory if it doesn't exist
      const outputDir = path.dirname(this.config.outputMarkdownPath);
      await fs.mkdir(outputDir, { recursive: true });
      let markdown = `# 🧪 Allure Test Results Analysis\n\n`;
      markdown += `**Generated:** ${new Date(report.timestamp).toLocaleString()}\n\n`;

      // Statistics
      markdown += `## 📊 Statistics\n\n`;
      markdown += `| Metric | Value |\n`;
      markdown += `|--------|-------|\n`;
      markdown += `| Total Tests | ${report.statistics.total} |\n`;
      markdown += `| Passed | ${report.statistics.passed} ✅ |\n`;
      markdown += `| Failed | ${report.statistics.failed} ❌ |\n`;
      markdown += `| Skipped | ${report.statistics.skipped} ⏭️ |\n`;
      markdown += `| Pass Rate | ${report.statistics.passRate} |\n\n`;

      // Summary
      if (report.analysis?.summary) {
        markdown += `## 📝 Summary\n\n`;
        markdown += `${report.analysis.summary}\n\n`;
      }

      // Failed tests list with descriptions
      if (failures && failures.length > 0) {
        markdown += `## ❌ Failed Tests\n\n`;
        for (const failure of failures) {
          markdown += `### ${failure.name}\n\n`;
          markdown += `- **Error:** ${failure.error}\n`;
          if (failure.links && failure.links.length > 0) {
            markdown += `- **Links:** `;
            markdown += failure.links.map(link => `[${link.name}](${link.url})`).join(', ');
            markdown += `\n`;
          }
          markdown += `\n`;
        }
      }

      // Issues with recommendations
      if (report.analysis?.issues && report.analysis.issues.length > 0) {
        markdown += `## 🔍 Detailed Analysis\n\n`;
        for (const issue of report.analysis.issues) {
          const severityEmoji: Record<string, string> = {
            critical: '🔴',
            high: '🟠',
            medium: '🟡',
            low: '🟢'
          };

          markdown += `### ${severityEmoji[issue.severity] || '⚪'} ${issue.category}\n\n`;
          markdown += `- **Root Cause:** ${issue.rootCause}\n`;
          markdown += `- **Severity:** ${issue.severity}\n`;
          markdown += `- **Flaky Test:** ${issue.isFlaky ? 'Yes' : 'No'}\n`;
          markdown += `- **Affected Tests:** ${issue.affectedTests.length}\n`;
          markdown += `- **Recommendation:** ${issue.recommendation}\n\n`;

          if (issue.affectedTests && issue.affectedTests.length > 0) {
            markdown += `**Tests affected:**\n`;
            issue.affectedTests.slice(0, 10).forEach(test => {
              markdown += `- ${test}\n`;
            });
            if (issue.affectedTests.length > 10) {
              markdown += `- ... and ${issue.affectedTests.length - 10} more\n`;
            }
            markdown += `\n`;
          }
        }
      }

      await fs.writeFile(this.config.outputMarkdownPath, markdown, 'utf8');

      console.log(`✅ Markdown report saved: ${this.config.outputMarkdownPath}`);
    } catch (err) {
      const error = err as Error;
      console.error('Markdown report generation error:', error.message);
    }
  }
}
