import { chromium } from 'playwright-core';

// Browserless runs the browser for us over CDP. Get a token from https://browserless.io/account/
const ENDPOINT = 'wss://production-sfo.browserless.io';
const TARGET_URL = process.argv[2] || 'https://example.com/';

async function main() {
  const token = (process.env.BROWSERLESS_TOKEN || '').trim();
  if (!token) {
    console.error('BROWSERLESS_TOKEN is empty. Copy the token from the Browserless dashboard (see .env.example).');
    process.exitCode = 1;
    return;
  }

  // Keep the token out of logs: build the URL, never print it.
  const wsEndpoint = new URL(ENDPOINT);
  wsEndpoint.searchParams.set('token', token);

  // connectOverCDP keeps the remote browser. newContext() would drop Browserless launch settings.
  const browser = await chromium.connectOverCDP(wsEndpoint.toString());
  try {
    const context = browser.contexts()[0];
    const page = await context.newPage();
    const response = await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    console.log(`Browserless answered: HTTP ${response ? response.status() : 'no response'} for ${TARGET_URL}`);
    console.log(`Page title: ${await page.title()}`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(`Browserless check failed: ${error.message}`);
  process.exitCode = 1;
});

