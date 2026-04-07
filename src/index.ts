import express from 'express';
import { config } from './config';
import { router } from './api/router';
import { startScheduler } from './scheduler';

const app = express();

app.use(express.json());
app.use('/api', router);

app.listen(config.server.port, () => {
  console.log(`[OpsAgent] Server running on port ${config.server.port}`);
  startScheduler();
  console.log('[OpsAgent] All systems initialized.');
});
