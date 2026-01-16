import axios from 'axios';
import { AnalysisReport, Issue, AppConfig } from './types';

export class JiraService {
  constructor(private config: AppConfig) {}

  async createIssues(report: AnalysisReport): Promise<void> {
    if (!this.config.jiraUrl || !this.config.jiraToken) {
      console.log('⚠️ Jira not configured');
      return;
    }

    console.log('📋 Creating Jira issues...');

    const criticalIssues = (report.analysis?.issues || [])
      .filter(i => i.severity === 'critical' || i.severity === 'high')
      .slice(0, 5); // Maximum 5 bugs at a time

    for (const issue of criticalIssues) {
      try {
        await this.createJiraIssue(issue);
        console.log(`✅ Created issue for ${issue.category}`);
      } catch (err) {
        const error = err as Error;
        console.error(`Issue creation error: ${error.message}`);
      }
    }
  }

  private async createJiraIssue(issue: Issue): Promise<void> {
    await axios.post(
      `${this.config.jiraUrl}/rest/api/2/issue`,
      {
        fields: {
          project: { key: this.config.jiraProjectKey },
          summary: `[Auto] ${issue.category}: ${issue.affectedTests.length} tests failed`,
          description: `
Root Cause: ${issue.rootCause}

Recommendation: ${issue.recommendation}

Affected Tests:
${issue.affectedTests.map(t => `- ${t}`).join('\n')}

Is Flaky: ${issue.isFlaky ? 'Yes' : 'No'}
          `,
          issuetype: { name: 'Bug' },
          priority: { name: issue.severity === 'critical' ? 'Highest' : 'High' },
          labels: ['auto-created', 'ui-tests', issue.category]
        }
      },
      {
        headers: {
          Authorization: `Bearer ${this.config.jiraToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
  }
}
