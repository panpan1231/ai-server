import { AlertEvent, Severity } from '../types';
import { addEvent } from '../memory/events';
import { analyzeAlert } from '../ai/claude';
import { postAlert, postAnalysisInThread } from './bot';

export async function handleAlert(alert: AlertEvent): Promise<void> {
  addEvent(alert);

  const threadTs = await postAlert(alert);

  // Only trigger AI analysis for P1 and P2
  if ((alert.severity === 'P1' || alert.severity === 'P2') && threadTs) {
    try {
      const analysis = await analyzeAlert(alert);
      alert.aiAnalysis = JSON.stringify(analysis);
      await postAnalysisInThread(threadTs, alert, analysis);
      console.log(`[Alert] ${alert.severity} analyzed and posted: ${alert.title}`);
    } catch (err) {
      console.error(`[Alert] AI analysis failed for ${alert.id}:`, err);
    }
  } else {
    console.log(`[Alert] ${alert.severity} posted without analysis: ${alert.title}`);
  }
}

export function classifySeverity(params: {
  serviceDown?: boolean;
  costSpikePercent?: number;
  cpuHigh?: boolean;
}): Severity {
  if (params.serviceDown) return 'P1';
  if (params.costSpikePercent && params.costSpikePercent >= 50) return 'P1';
  if (params.costSpikePercent && params.costSpikePercent >= 20) return 'P2';
  if (params.cpuHigh) return 'P2';
  return 'P3';
}
