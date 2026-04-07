import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config';
import { AiAnalysis, AlertEvent, Session } from '../types';
import { formatEventsForContext } from '../memory/events';
import { ALERT_ANALYSIS_PROMPT, DAILY_REPORT_PROMPT, BOSS_QA_SYSTEM_PROMPT } from './prompts';

const client = new Anthropic({ apiKey: config.anthropic.apiKey });

export async function analyzeAlert(alert: AlertEvent): Promise<AiAnalysis> {
  const history = formatEventsForContext();
  const prompt = ALERT_ANALYSIS_PROMPT
    .replace('{history}', history)
    .replace('{alert}', `${alert.severity} | ${alert.source} | ${alert.title}: ${alert.detail}`);

  const response = await client.messages.create({
    model: config.anthropic.model,
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  });

  const text = response.content[0].type === 'text' ? response.content[0].text : '';
  try {
    return JSON.parse(text);
  } catch {
    return {
      possibleCauses: ['Unable to parse AI response'],
      suggestedActions: ['Manual investigation recommended'],
      relatedHistory: null,
    };
  }
}

export async function generateDailyReport(awsData: string): Promise<string> {
  const history = formatEventsForContext();
  const prompt = DAILY_REPORT_PROMPT
    .replace('{data}', awsData)
    .replace('{history}', history);

  const response = await client.messages.create({
    model: config.anthropic.model,
    max_tokens: 2048,
    messages: [{ role: 'user', content: prompt }],
  });

  return response.content[0].type === 'text' ? response.content[0].text : '';
}

export async function chatWithBoss(session: Session, userMessage: string): Promise<string> {
  const history = formatEventsForContext();
  const systemPrompt = BOSS_QA_SYSTEM_PROMPT.replace('{history}', history);

  session.messages.push({ role: 'user', content: userMessage });

  const response = await client.messages.create({
    model: config.anthropic.model,
    max_tokens: 2048,
    system: systemPrompt,
    messages: session.messages,
  });

  const assistantMessage = response.content[0].type === 'text' ? response.content[0].text : '';
  session.messages.push({ role: 'assistant', content: assistantMessage });

  return assistantMessage;
}
