import {
  CostExplorerClient,
  GetCostAndUsageCommand,
} from '@aws-sdk/client-cost-explorer';
import { EC2Client, DescribeInstancesCommand } from '@aws-sdk/client-ec2';
import { RDSClient, DescribeDBInstancesCommand } from '@aws-sdk/client-rds';
import {
  CloudWatchClient,
  GetMetricStatisticsCommand,
} from '@aws-sdk/client-cloudwatch';
import { config } from '../config';
import { AlertEvent, AwsCheckResult, Severity } from '../types';
import { randomUUID } from 'crypto';

const ce = new CostExplorerClient({ region: 'us-east-1' }); // Cost Explorer is always us-east-1
const ec2 = new EC2Client({ region: config.aws.region });
const rds = new RDSClient({ region: config.aws.region });
const cw = new CloudWatchClient({ region: config.aws.region });

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

// ── Cost Check ──────────────────────────────────────────────────────────────

export async function checkCosts(): Promise<AlertEvent[]> {
  const alerts: AlertEvent[] = [];
  try {
    const [todayResult, yesterdayResult] = await Promise.all([
      ce.send(
        new GetCostAndUsageCommand({
          TimePeriod: { Start: daysAgo(1), End: today() },
          Granularity: 'DAILY',
          Metrics: ['UnblendedCost'],
        }),
      ),
      ce.send(
        new GetCostAndUsageCommand({
          TimePeriod: { Start: daysAgo(2), End: daysAgo(1) },
          Granularity: 'DAILY',
          Metrics: ['UnblendedCost'],
        }),
      ),
    ]);

    const todayCost = parseFloat(
      todayResult.ResultsByTime?.[0]?.Total?.UnblendedCost?.Amount || '0',
    );
    const yesterdayCost = parseFloat(
      yesterdayResult.ResultsByTime?.[0]?.Total?.UnblendedCost?.Amount || '0',
    );

    if (yesterdayCost > 0) {
      const increaseRate = (todayCost - yesterdayCost) / yesterdayCost;

      if (increaseRate >= config.thresholds.costIncreaseP1) {
        alerts.push({
          id: randomUUID(),
          timestamp: new Date().toISOString(),
          severity: 'P1',
          source: 'aws-cost',
          title: 'Cost spike detected (P1)',
          detail: `Today: $${todayCost.toFixed(2)}, Yesterday: $${yesterdayCost.toFixed(2)}, Increase: ${(increaseRate * 100).toFixed(1)}%`,
        });
      } else if (increaseRate >= config.thresholds.costIncreaseP2) {
        alerts.push({
          id: randomUUID(),
          timestamp: new Date().toISOString(),
          severity: 'P2',
          source: 'aws-cost',
          title: 'Cost increase detected (P2)',
          detail: `Today: $${todayCost.toFixed(2)}, Yesterday: $${yesterdayCost.toFixed(2)}, Increase: ${(increaseRate * 100).toFixed(1)}%`,
        });
      }
    }
  } catch (err) {
    console.error('[AWS] Cost check failed:', err);
  }
  return alerts;
}

// ── EC2 Check ───────────────────────────────────────────────────────────────

export async function checkEC2(): Promise<{ alerts: AlertEvent[]; summary: string }> {
  const alerts: AlertEvent[] = [];
  let summary = '';
  try {
    const result = await ec2.send(new DescribeInstancesCommand({}));
    const instances = result.Reservations?.flatMap((r) => r.Instances || []) || [];

    const running = instances.filter((i) => i.State?.Name === 'running');
    const stopped = instances.filter((i) => i.State?.Name === 'stopped');
    const other = instances.filter(
      (i) => i.State?.Name !== 'running' && i.State?.Name !== 'stopped',
    );

    summary = `EC2: ${running.length} running, ${stopped.length} stopped, ${other.length} other`;

    for (const inst of other) {
      const name = inst.Tags?.find((t) => t.Key === 'Name')?.Value || inst.InstanceId;
      alerts.push({
        id: randomUUID(),
        timestamp: new Date().toISOString(),
        severity: 'P1',
        source: 'aws-ec2',
        title: `EC2 instance abnormal state: ${inst.State?.Name}`,
        detail: `Instance ${name} (${inst.InstanceId}) is in state: ${inst.State?.Name}`,
      });
    }
  } catch (err) {
    console.error('[AWS] EC2 check failed:', err);
    summary = 'EC2: check failed';
  }
  return { alerts, summary };
}

// ── RDS Check ───────────────────────────────────────────────────────────────

export async function checkRDS(): Promise<{ alerts: AlertEvent[]; summary: string }> {
  const alerts: AlertEvent[] = [];
  let summary = '';
  try {
    const result = await rds.send(new DescribeDBInstancesCommand({}));
    const instances = result.DBInstances || [];

    const available = instances.filter((i) => i.DBInstanceStatus === 'available');
    const other = instances.filter((i) => i.DBInstanceStatus !== 'available');

    summary = `RDS: ${available.length} available, ${other.length} other`;

    for (const inst of other) {
      alerts.push({
        id: randomUUID(),
        timestamp: new Date().toISOString(),
        severity: 'P1',
        source: 'aws-rds',
        title: `RDS instance abnormal: ${inst.DBInstanceStatus}`,
        detail: `RDS ${inst.DBInstanceIdentifier} is in state: ${inst.DBInstanceStatus}`,
      });
    }
  } catch (err) {
    console.error('[AWS] RDS check failed:', err);
    summary = 'RDS: check failed';
  }
  return { alerts, summary };
}

// ── CPU Check ───────────────────────────────────────────────────────────────

export async function checkCPU(): Promise<AlertEvent[]> {
  const alerts: AlertEvent[] = [];
  try {
    const ec2Result = await ec2.send(new DescribeInstancesCommand({
      Filters: [{ Name: 'instance-state-name', Values: ['running'] }],
    }));
    const instances = ec2Result.Reservations?.flatMap((r) => r.Instances || []) || [];

    const now = new Date();
    const thirtyMinAgo = new Date(now.getTime() - 30 * 60 * 1000);

    for (const inst of instances) {
      const metrics = await cw.send(
        new GetMetricStatisticsCommand({
          Namespace: 'AWS/EC2',
          MetricName: 'CPUUtilization',
          Dimensions: [{ Name: 'InstanceId', Value: inst.InstanceId! }],
          StartTime: thirtyMinAgo,
          EndTime: now,
          Period: 300,
          Statistics: ['Average'],
        }),
      );

      const datapoints = metrics.Datapoints || [];
      const highCpu = datapoints.filter(
        (dp) => (dp.Average || 0) > config.thresholds.cpuHighPercent,
      );

      if (highCpu.length >= 3) {
        const name = inst.Tags?.find((t) => t.Key === 'Name')?.Value || inst.InstanceId;
        const avgCpu = (
          highCpu.reduce((sum, dp) => sum + (dp.Average || 0), 0) / highCpu.length
        ).toFixed(1);

        alerts.push({
          id: randomUUID(),
          timestamp: new Date().toISOString(),
          severity: 'P2',
          source: 'aws-cpu',
          title: `High CPU on ${name}`,
          detail: `Instance ${inst.InstanceId} CPU avg ${avgCpu}% (>${config.thresholds.cpuHighPercent}%) over last 30 min`,
        });
      }
    }
  } catch (err) {
    console.error('[AWS] CPU check failed:', err);
  }
  return alerts;
}

// ── Full Check ──────────────────────────────────────────────────────────────

export async function runFullCheck(): Promise<AwsCheckResult> {
  const [costAlerts, ec2Result, rdsResult, cpuAlerts] = await Promise.all([
    checkCosts(),
    checkEC2(),
    checkRDS(),
    checkCPU(),
  ]);

  const alerts = [...costAlerts, ...ec2Result.alerts, ...rdsResult.alerts, ...cpuAlerts];
  const summary = [ec2Result.summary, rdsResult.summary].join('\n');

  return { alerts, summary };
}

// ── Data for Daily Report ───────────────────────────────────────────────────

export async function gatherDailyReportData(): Promise<string> {
  try {
    const [costResult, ec2Result, rdsResult] = await Promise.all([
      ce.send(
        new GetCostAndUsageCommand({
          TimePeriod: { Start: daysAgo(7), End: today() },
          Granularity: 'DAILY',
          Metrics: ['UnblendedCost'],
        }),
      ),
      checkEC2(),
      checkRDS(),
    ]);

    const costLines = (costResult.ResultsByTime || []).map(
      (r) => `${r.TimePeriod?.Start}: $${parseFloat(r.Total?.UnblendedCost?.Amount || '0').toFixed(2)}`,
    );

    return [
      '=== 7-Day Cost Trend ===',
      ...costLines,
      '',
      '=== Instance Status ===',
      ec2Result.summary,
      rdsResult.summary,
    ].join('\n');
  } catch (err) {
    console.error('[AWS] Daily report data failed:', err);
    return 'Failed to gather AWS data.';
  }
}
