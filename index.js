const fs = require('fs').promises;
const path = require('path');
const axios = require('axios');
const TelegramBot = require('node-telegram-bot-api');
const AdmZip = require('adm-zip');
require('dotenv').config();

// Configuration
const CONFIG = {
  allureResultsPath: process.env.ALLURE_RESULTS_PATH || './allure-results',
  allureArchiveUrl: process.env.ALLURE_ARCHIVE_URL,
  openaiApiKey: process.env.OPENAI_API_KEY,
  slackWebhook: process.env.SLACK_WEBHOOK_URL,
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
  telegramChatId: process.env.TELEGRAM_CHAT_ID,
  jiraUrl: process.env.JIRA_URL,
  jiraToken: process.env.JIRA_TOKEN,
  jiraProjectKey: process.env.JIRA_PROJECT_KEY || 'TEST',
  outputPath: './analysis-report.json',
  outputMarkdownPath: './analysis-report.md',
  tempDir: './temp'
};

class AllureAnalyzer {
  constructor() {
    this.testResults = [];
    this.failures = [];
    this.analysis = null;
  }

  // Parse Allure JSON results
  async parseAllureResults() {
    console.log('📊 Parsing Allure results...');
    
    try {
      const files = await fs.readdir(CONFIG.allureResultsPath);
      const resultFiles = files.filter(f => f.endsWith('-result.json'));

      for (const file of resultFiles) {
        const filePath = path.join(CONFIG.allureResultsPath, file);
        const content = await fs.readFile(filePath, 'utf8');
        const result = JSON.parse(content);
        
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
        skipped: this.testResults.filter(t => t.status === 'skipped').length
      };
      
    } catch (err) {
      console.error('Parsing error:', err.message);
      throw err;
    }
  }

  // Extract steps where test failed
  extractFailedSteps(steps = []) {
    const failedSteps = [];
    
    const findFailed = (stepList) => {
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

  // Find screenshot
  findScreenshot(attachments = []) {
    const screenshot = attachments.find(a => 
      a.type && a.type.includes('image')
    );
    return screenshot ? screenshot.source : null;
  }

  // AI analysis of failures using GPT
  async analyzeFailuresWithAI() {
    if (this.failures.length === 0) {
      console.log('✅ No failures to analyze!');
      return { summary: 'All tests passed successfully', issues: [] };
    }

    console.log('🤖 Analyzing failures with AI...');

    try {
      // Group similar errors
      const groupedErrors = this.groupSimilarErrors();

      // Build prompt for GPT
      const prompt = this.buildAnalysisPrompt(groupedErrors);

      // Request to OpenAI API
      const response = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
          model: 'gpt-4',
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
          response_format: { type: "json_object" }
        },
        {
          headers: {
            'Authorization': `Bearer ${CONFIG.openaiApiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      this.analysis = JSON.parse(response.data.choices[0].message.content);
      console.log('✅ Analysis completed');

      return this.analysis;

    } catch (err) {
      console.error('AI analysis error:', err.message);
      return this.generateFallbackAnalysis(groupedErrors);
    }
  }

  // Group similar errors
  groupSimilarErrors() {
    const groups = new Map();
    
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
      
      const group = groups.get(errorKey);
      group.count++;
      group.tests.push(failure.name);
      group.avgDuration += failure.duration;
    }
    
    // Calculate average duration
    for (const [key, group] of groups) {
      group.avgDuration = Math.round(group.avgDuration / group.count);
    }

    // Sort by number of failures
    return Array.from(groups.values())
      .sort((a, b) => b.count - a.count);
  }

  // Normalize error (remove dynamic data)
  normalizeError(error) {
    return error
      .replace(/\d+/g, 'N')                    // numbers
      .replace(/[a-f0-9-]{36}/g, 'UUID')       // UUID
      .replace(/0x[a-f0-9]+/g, '0xHEX')        // hex
      .replace(/["'].*?["']/g, '"STRING"')     // strings
      .replace(/line \d+/g, 'line N')          // line numbers
      .slice(0, 200);                          // first 200 characters
  }

  // Build prompt for AI
  buildAnalysisPrompt(groupedErrors) {
    return `
Analyze UI test results and provide recommendations.

STATISTICS:
- Total tests: ${this.testResults.length}
- Failed: ${this.failures.length}
- Passed: ${this.testResults.filter(t => t.status === 'passed').length}

GROUPED ERRORS:
${groupedErrors.map((group, idx) => `
${idx + 1}. Pattern: ${group.errorPattern}
   Count: ${group.count} tests
   Tests: ${group.tests.slice(0, 3).join(', ')}${group.tests.length > 3 ? '...' : ''}
   Original error: ${group.originalError}
   Average duration: ${group.avgDuration}ms
`).join('\n')}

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

  // Fallback analysis without AI
  generateFallbackAnalysis(groupedErrors) {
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

  // Simple error categorization
  detectCategory(error) {
    const lowerError = error.toLowerCase();
    if (lowerError.includes('timeout')) return 'timeout';
    if (lowerError.includes('network') || lowerError.includes('fetch')) return 'network';
    if (lowerError.includes('element') || lowerError.includes('selector')) return 'locator';
    if (lowerError.includes('assert')) return 'assertion';
    if (lowerError.includes('permission')) return 'permissions';
    return 'other';
  }

  categorizeErrors(groupedErrors) {
    const categories = new Map();
    
    for (const group of groupedErrors) {
      const category = this.detectCategory(group.originalError);
      if (!categories.has(category)) {
        categories.set(category, { name: category, count: 0, severity: 'medium' });
      }
      categories.get(category).count += group.count;
    }
    
    return Array.from(categories.values());
  }

  // Generate report
  async generateReport() {
    console.log('📝 Generating report...');
    
    const report = {
      timestamp: new Date().toISOString(),
      statistics: {
        total: this.testResults.length,
        passed: this.testResults.filter(t => t.status === 'passed').length,
        failed: this.failures.length,
        skipped: this.testResults.filter(t => t.status === 'skipped').length,
        passRate: ((this.testResults.filter(t => t.status === 'passed').length / this.testResults.length) * 100).toFixed(2) + '%'
      },
      analysis: this.analysis,
      failures: this.failures,
      groupedErrors: this.groupSimilarErrors()
    };
    
    await fs.writeFile(
      CONFIG.outputPath,
      JSON.stringify(report, null, 2),
      'utf8'
    );

    console.log(`✅ Report saved: ${CONFIG.outputPath}`);
    return report;
  }

  // Send to Slack
  async sendToSlack(report) {
    if (!CONFIG.slackWebhook) {
      console.log('⚠️ Slack webhook not configured');
      return;
    }

    console.log('📤 Sending to Slack...');
    
    const color = report.statistics.failed === 0 ? 'good' : 
                  report.statistics.failed > 10 ? 'danger' : 'warning';
    
    const topIssues = (report.analysis?.issues || [])
      .filter(i => i.severity === 'critical' || i.severity === 'high')
      .slice(0, 3)
      .map(i => `• *${i.category}*: ${i.affectedTests.length} tests - ${i.recommendation}`)
      .join('\n');

    try {
      await axios.post(CONFIG.slackWebhook, {
        attachments: [{
          color: color,
          title: '🧪 Test Results Analysis',
          fields: [
            {
              title: 'Statistics',
              value: `Total: ${report.statistics.total} | Passed: ${report.statistics.passed} | Failed: ${report.statistics.failed} | Pass Rate: ${report.statistics.passRate}`,
              short: false
            },
            {
              title: 'Top Issues',
              value: topIssues || 'No critical issues',
              short: false
            }
          ],
          footer: 'Allure AI Analyzer',
          ts: Math.floor(Date.now() / 1000)
        }]
      });

      console.log('✅ Sent to Slack');
    } catch (err) {
      console.error('Slack sending error:', err.message);
    }
  }

  // Create issues in Jira
  async createJiraIssues(report) {
    if (!CONFIG.jiraUrl || !CONFIG.jiraToken) {
      console.log('⚠️ Jira not configured');
      return;
    }

    console.log('📋 Creating Jira issues...');

    const criticalIssues = (report.analysis?.issues || [])
      .filter(i => i.severity === 'critical' || i.severity === 'high')
      .slice(0, 5); // Maximum 5 bugs at a time

    for (const issue of criticalIssues) {
      try {
        await axios.post(
          `${CONFIG.jiraUrl}/rest/api/2/issue`,
          {
            fields: {
              project: { key: CONFIG.jiraProjectKey },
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
              'Authorization': `Bearer ${CONFIG.jiraToken}`,
              'Content-Type': 'application/json'
            }
          }
        );

        console.log(`✅ Created issue for ${issue.category}`);
      } catch (err) {
        console.error(`Issue creation error: ${err.message}`);
      }
    }
  }

  // Send to Telegram
  async sendToTelegram(report) {
    if (!CONFIG.telegramBotToken || !CONFIG.telegramChatId) {
      console.log('⚠️ Telegram not configured');
      return;
    }

    console.log('📤 Sending to Telegram...');

    try {
      const bot = new TelegramBot(CONFIG.telegramBotToken);

      const topIssues = (report.analysis?.issues || [])
        .filter(i => i.severity === 'critical' || i.severity === 'high')
        .slice(0, 3)
        .map((i, idx) => `${idx + 1}. *${i.category}*: ${i.affectedTests.length} tests\n   ${i.recommendation}`)
        .join('\n\n');

      const message = `
🧪 *Test Results Analysis*

📊 *Statistics:*
• Total: ${report.statistics.total}
• Passed: ${report.statistics.passed} ✅
• Failed: ${report.statistics.failed} ❌
• Pass Rate: ${report.statistics.passRate}

${topIssues ? `🔍 *Top Issues:*\n${topIssues}` : '✅ No critical issues'}

🤖 _Generated by Allure AI Analyzer_
`;

      await bot.sendMessage(CONFIG.telegramChatId, message, { parse_mode: 'Markdown' });

      console.log('✅ Sent to Telegram');
    } catch (err) {
      console.error('Telegram sending error:', err.message);
    }
  }

  // Generate Markdown report
  async generateMarkdownReport(report) {
    console.log('📝 Generating Markdown report...');

    try {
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

      // Categories
      if (report.analysis?.categories && report.analysis.categories.length > 0) {
        markdown += `## 🏷️ Problem Categories\n\n`;
        for (const cat of report.analysis.categories) {
          const severityEmoji = {
            critical: '🔴',
            high: '🟠',
            medium: '🟡',
            low: '🟢'
          }[cat.severity] || '⚪';
          markdown += `- ${severityEmoji} **${cat.name}**: ${cat.count} tests (${cat.severity})\n`;
        }
        markdown += `\n`;
      }

      // Failed tests list with descriptions
      if (this.failures && this.failures.length > 0) {
        markdown += `## ❌ Failed Tests\n\n`;
        for (const failure of this.failures) {
          markdown += `### ${failure.name}\n\n`;
          markdown += `- **Status:** ${failure.status}\n`;
          markdown += `- **Error:** ${failure.error}\n`;
          if (failure.fullName) {
            markdown += `- **Full Name:** \`${failure.fullName}\`\n`;
          }
          markdown += `- **Duration:** ${Math.round(failure.duration / 1000)}s\n`;
          if (failure.screenshot) {
            markdown += `- **Screenshot:** ${failure.screenshot}\n`;
          }
          markdown += `\n`;
        }
      }

      // Issues with recommendations
      if (report.analysis?.issues && report.analysis.issues.length > 0) {
        markdown += `## 🔍 Detailed Analysis\n\n`;
        for (const issue of report.analysis.issues) {
          const severityEmoji = {
            critical: '🔴',
            high: '🟠',
            medium: '🟡',
            low: '🟢'
          }[issue.severity] || '⚪';

          markdown += `### ${severityEmoji} ${issue.category}\n\n`;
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

      // General recommendations
      if (report.analysis?.generalRecommendations && report.analysis.generalRecommendations.length > 0) {
        markdown += `## 💡 General Recommendations\n\n`;
        for (const rec of report.analysis.generalRecommendations) {
          markdown += `- ${rec}\n`;
        }
        markdown += `\n`;
      }

      markdown += `\n---\n\n`;
      markdown += `_Report generated by [Allure AI Analyzer](https://github.com/your-repo/allure-ai-analyzer)_\n`;

      await fs.writeFile(CONFIG.outputMarkdownPath, markdown, 'utf8');

      console.log(`✅ Markdown report saved: ${CONFIG.outputMarkdownPath}`);
    } catch (err) {
      console.error('Markdown report generation error:', err.message);
    }
  }

  // Download and extract zip archive
  async downloadAndExtractArchive() {
    if (!CONFIG.allureArchiveUrl) {
      return;
    }

    console.log('📦 Downloading archive from URL...');

    try {
      // Create temp directory
      await fs.mkdir(CONFIG.tempDir, { recursive: true });

      const archivePath = path.join(CONFIG.tempDir, 'allure-archive.zip');

      // Check if URL is local file or remote
      if (CONFIG.allureArchiveUrl.startsWith('http://') || CONFIG.allureArchiveUrl.startsWith('https://')) {
        // Download from URL
        const response = await axios.get(CONFIG.allureArchiveUrl, {
          responseType: 'arraybuffer'
        });

        await fs.writeFile(archivePath, response.data);
        console.log('✅ Archive downloaded');
      } else {
        // It's a local path
        const sourceBuffer = await fs.readFile(CONFIG.allureArchiveUrl);
        await fs.writeFile(archivePath, sourceBuffer);
        console.log('✅ Archive copied from local path');
      }

      // Extract archive
      console.log('📂 Extracting archive...');
      const zip = new AdmZip(archivePath);
      zip.extractAllTo(CONFIG.allureResultsPath, true);

      console.log(`✅ Archive extracted to ${CONFIG.allureResultsPath}`);

      // Clean up
      await fs.unlink(archivePath);
    } catch (err) {
      console.error('Archive download/extract error:', err.message);
      throw err;
    }
  }

  // Main run method
  async run() {
    try {
      console.log('🚀 Starting Allure AI Analyzer\n');

      // 0. Download and extract archive if URL provided
      if (CONFIG.allureArchiveUrl) {
        await this.downloadAndExtractArchive();
      }

      // 1. Parse results
      await this.parseAllureResults();

      // 2. AI analysis
      await this.analyzeFailuresWithAI();

      // 3. Generate report
      const report = await this.generateReport();

      // 4. Generate Markdown report
      await this.generateMarkdownReport(report);

      // 5. Notifications
      await this.sendToSlack(report);
      await this.sendToTelegram(report);

      // 6. Create tasks
      await this.createJiraIssues(report);

      console.log('\n✅ Analysis completed successfully!');

      // Output brief summary
      if (this.analysis) {
        console.log('\n📊 BRIEF SUMMARY:');
        console.log(this.analysis.summary);
        console.log('\nPROBLEM CATEGORIES:');
        (this.analysis.categories || []).forEach(cat => {
          console.log(`  - ${cat.name}: ${cat.count} (${cat.severity})`);
        });
      }

    } catch (err) {
      console.error('❌ Critical error:', err.message);
      process.exit(1);
    }
  }
}

// Run
const analyzer = new AllureAnalyzer();
analyzer.run();