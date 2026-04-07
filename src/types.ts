export type Severity = 'P1' | 'P2' | 'P3';

export interface AlertEvent {
  id: string;
  timestamp: string;
  severity: Severity;
  source: 'aws-cost' | 'aws-ec2' | 'aws-rds' | 'aws-cpu' | 'slack-alert';
  title: string;
  detail: string;
  aiAnalysis?: string;
}

export interface AiAnalysis {
  possibleCauses: string[];
  suggestedActions: string[];
  relatedHistory: string | null;
}

export interface Session {
  id: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  lastActiveAt: number;
}

export interface AwsCheckResult {
  alerts: AlertEvent[];
  summary: string;
}

export interface DailyReport {
  date: string;
  costSummary: string;
  ec2Summary: string;
  rdsSummary: string;
  alerts: AlertEvent[];
}
