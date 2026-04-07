import { Router, Request, Response } from 'express';
import { askHandler } from './ask';
import { alertWebhookHandler } from './webhook';

const router = Router();

// Boss Q&A endpoint
router.post('/ask', askHandler);

// Webhook for external alert servers to push alerts
router.post('/webhook/alert', alertWebhookHandler);

// Health check
router.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export { router };
