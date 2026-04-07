import cron from 'node-cron';
import { runFullCheck, gatherDailyReportData } from './aws/monitor';
import { handleAlert } from './slack/alerts';
import { generateDailyReport } from './ai/claude';
import { postDailyReport } from './slack/bot';
import { cleanExpiredSessions } from './memory/sessions';

export function startScheduler(): void {
  // Every hour: AWS cost + resource check
  cron.schedule('0 * * * *', async () => {
    console.log('[Scheduler] Running hourly AWS check...');
    try {
      const result = await runFullCheck();
      console.log(`[Scheduler] Hourly check done. ${result.alerts.length} alert(s) found.`);
      for (const alert of result.alerts) {
        await handleAlert(alert);
      }
    } catch (err) {
      console.error('[Scheduler] Hourly check failed:', err);
    }
  });

  // Every day at 09:00 (JST = UTC+9, so 00:00 UTC)
  cron.schedule('0 0 * * *', async () => {
    console.log('[Scheduler] Generating daily report...');
    try {
      const awsData = await gatherDailyReportData();
      const report = await generateDailyReport(awsData);
      await postDailyReport(report);
      console.log('[Scheduler] Daily report sent.');
    } catch (err) {
      console.error('[Scheduler] Daily report failed:', err);
    }
  });

  // Every 10 minutes: clean expired sessions
  cron.schedule('*/10 * * * *', () => {
    cleanExpiredSessions();
  });

  console.log('[Scheduler] Cron jobs started:');
  console.log('  - Hourly AWS check (every hour at :00)');
  console.log('  - Daily report (09:00 JST / 00:00 UTC)');
  console.log('  - Session cleanup (every 10 min)');
}
