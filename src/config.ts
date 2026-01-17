import dotenv from 'dotenv';
import { AppConfig } from './types';

dotenv.config();

export const config: AppConfig = {
  allureResultsPath: process.env.ALLURE_RESULTS_PATH || './allure-results',
  allureArchiveUrl: process.env.ALLURE_ARCHIVE_URL,
  openaiApiKey: process.env.OPENAI_API_KEY,
  slackWebhook: process.env.SLACK_WEBHOOK_URL,
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
  telegramChatId: process.env.TELEGRAM_CHAT_ID,
  jiraUrl: process.env.JIRA_URL,
  jiraToken: process.env.JIRA_TOKEN,
  jiraProjectKey: process.env.JIRA_PROJECT_KEY || 'TEST',
  outputPath: './results/analysis-report.json',
  outputMarkdownPath: './results/analysis-report.md',
  tempDir: './temp'
};
