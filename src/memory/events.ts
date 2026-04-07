import { AlertEvent } from '../types';
import { config } from '../config';

const recentEvents: AlertEvent[] = [];

export function addEvent(event: AlertEvent): void {
  recentEvents.push(event);
  if (recentEvents.length > config.memory.maxEvents) {
    recentEvents.shift();
  }
}

export function getRecentEvents(): AlertEvent[] {
  return [...recentEvents];
}

export function formatEventsForContext(): string {
  if (recentEvents.length === 0) return 'No recent events.';
  return recentEvents
    .map((e) => `[${e.timestamp}] ${e.severity} | ${e.source} | ${e.title}: ${e.detail}`)
    .join('\n');
}
