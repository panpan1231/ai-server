export const config = {
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY || '',
    model: 'claude-sonnet-4-6-20250514',
  },
  aws: {
    region: process.env.AWS_REGION || 'ap-northeast-1',
  },
  slack: {
    botToken: process.env.SLACK_BOT_TOKEN || '',
    signingSecret: process.env.SLACK_SIGNING_SECRET || '',
    opsAlertsChannel: process.env.SLACK_OPS_ALERTS_CHANNEL || 'ops-alerts',
    dailyReportChannel: process.env.SLACK_DAILY_REPORT_CHANNEL || 'daily-report',
  },
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
  },
  thresholds: {
    costIncreaseP1: 0.5,   // 50%+ cost spike → P1
    costIncreaseP2: 0.2,   // 20~50% cost spike → P2
    cpuHighPercent: 85,     // CPU > 85% → alert
  },
  memory: {
    maxEvents: 20,
    sessionTimeoutMs: 30 * 60 * 1000, // 30 minutes
  },
};
