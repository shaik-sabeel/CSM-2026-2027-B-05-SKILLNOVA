import { createApp } from './src/app.js';
import { config } from './src/config.js';
import { startReminderJob } from './src/services/notify.js';

createApp().listen(config.port, () => {
  console.log(`Skill Nova API running on port ${config.port}`);
});

// Session / deadline / revision reminders every 15 minutes (REMINDERS=off to disable).
if (process.env.REMINDERS !== 'off') startReminderJob();
