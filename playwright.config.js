const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests',
  use: { baseURL: 'http://localhost:4173', viewport: { width: 1280, height: 800 } },
  webServer: {
    command: 'npx serve -l 4173 -L -n --no-port-switching .',
    port: 4173,
    env: { NO_UPDATE_CHECK: '1' },
  },
});
