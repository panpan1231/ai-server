import { Request, Response } from 'express';
import { createSession, getSession } from '../memory/sessions';
import { chatWithBoss } from '../ai/claude';

export async function askHandler(req: Request, res: Response): Promise<void> {
  const { question, sessionId } = req.body;

  if (!question || typeof question !== 'string') {
    res.status(400).json({ error: 'Missing "question" field' });
    return;
  }

  let session = sessionId ? getSession(sessionId) : undefined;
  if (!session) {
    session = createSession();
  }

  try {
    const answer = await chatWithBoss(session, question);
    res.json({
      sessionId: session.id,
      answer,
    });
  } catch (err) {
    console.error('[Ask] Error:', err);
    res.status(500).json({ error: 'AI processing failed' });
  }
}
