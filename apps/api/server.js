import { createApp } from './src/app.js';
import { config } from './src/config.js';

createApp().listen(config.port, () => {
  console.log(`Skill Nova API running on port ${config.port}`);
});
