import { Request, Response } from 'express';
import { AlertEvent, Severity } from '../types';
import { handleAlert } from '../slack/alerts';
import { randomUUID } from 'crypto';

export async function alertWebhookHandler(req: Request, res: Response): Promise<void> {
  const { severity, title, detail, source } = req.body;

  if (!title || !detail) {
    res.status(400).json({ error: 'Missing "title" or "detail" field' });
    return;
  }

  const validSeverities: Severity[] = ['P1', 'P2', 'P3'];
  const alertSeverity: Severity = validSeverities.includes(severity) ? severity : 'P3';

  const alert: AlertEvent = {
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    severity: alertSeverity,
    source: source || 'slack-alert',
    title,
    detail,
  };

  // Process async, respond immediately
  handleAlert(alert).catch((err) => {
    console.error('[Webhook] Alert handling failed:', err);
  });

  res.json({ received: true, alertId: alert.id, severity: alertSeverity });
}
