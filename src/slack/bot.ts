import { WebClient } from '@slack/web-api';
import { config } from '../config';
import { AlertEvent, AiAnalysis } from '../types';

const slack = new WebClient(config.slack.botToken);

export async function postAlert(alert: AlertEvent): Promise<string | undefined> {
  const emoji = alert.severity === 'P1' ? ':rotating_light:' : alert.severity === 'P2' ? ':warning:' : ':information_source:';
  const result = await slack.chat.postMessage({
    channel: config.slack.opsAlertsChannel,
    text: `${emoji} *[${alert.severity}] ${alert.title}*\n${alert.detail}`,
  });
  return result.ts;
}

export async function postAnalysisInThread(
  threadTs: string,
  alert: AlertEvent,
  analysis: AiAnalysis,
): Promise<void> {
  const causes = analysis.possibleCauses.map((c, i) => `${i + 1}. ${c}`).join('\n');
  const actions = analysis.suggestedActions.map((a, i) => `${i + 1}. ${a}`).join('\n');
  const related = analysis.relatedHistory || 'No related historical events found.';

  const text = [
    ':robot_face: *AI Analysis*',
    '',
    '*Possible Causes:*',
    causes,
    '',
    '*Suggested Actions:*',
    actions,
    '',
    `*Related History:* ${related}`,
  ].join('\n');

  await slack.chat.postMessage({
    channel: config.slack.opsAlertsChannel,
    thread_ts: threadTs,
    text,
  });
}

export async function postDailyReport(report: string): Promise<void> {
  await slack.chat.postMessage({
    channel: config.slack.dailyReportChannel,
    text: `:sunrise: *Daily Ops Report*\n\n${report}`,
  });
}

export { slack };
