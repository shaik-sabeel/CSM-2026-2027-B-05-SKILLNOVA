import { createApp } from './src/app.js';
import { config } from './src/config.js';
import { startReminderJob } from './src/services/notify.js';
import { initErrorReporting, log } from './src/lib/monitoring.js';

await initErrorReporting();

createApp().listen(config.port, () => {
  log('info', `Skill Nova API running on port ${config.port}`);
});

// Session / deadline / revision reminders every 15 minutes (REMINDERS=off to disable).
if (process.env.REMINDERS !== 'off') startReminderJob();
