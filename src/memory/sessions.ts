import { Session } from '../types';
import { config } from '../config';
import { randomUUID } from 'crypto';

const sessions = new Map<string, Session>();

export function createSession(): Session {
  const session: Session = {
    id: randomUUID(),
    messages: [],
    lastActiveAt: Date.now(),
  };
  sessions.set(session.id, session);
  return session;
}

export function getSession(id: string): Session | undefined {
  const session = sessions.get(id);
  if (!session) return undefined;

  if (Date.now() - session.lastActiveAt > config.memory.sessionTimeoutMs) {
    sessions.delete(id);
    return undefined;
  }

  session.lastActiveAt = Date.now();
  return session;
}

export function cleanExpiredSessions(): void {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.lastActiveAt > config.memory.sessionTimeoutMs) {
      sessions.delete(id);
    }
  }
}
