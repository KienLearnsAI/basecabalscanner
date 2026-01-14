import 'dotenv/config';
import { fetchBasePairs, extractPairData } from './dexscreener.js';
import { sendTelegramAlert, testConnection } from './telegram.js';
import { wasAlertedRecently, recordAlert, getStats } from './storage.js';
import { filterPumps } from './filters.js';

const CONFIG = {
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
  telegramChatId: process.env.TELEGRAM_CHAT_ID,
  scanInterval: parseInt(process.env.SCAN_INTERVAL) || 30 * 60 * 1000,
  retryDelay: 5 * 60 * 1000
};

let isScanning = false;

async function scan() {
  if (isScanning) {
    console.log('[Scanner] Scan already in progress, skipping...');
    return;
  }

  isScanning = true;
  const startTime = Date.now();
  console.log('\n' + '='.repeat(60));
  console.log(`[Scanner] Starting scan at ${new Date().toISOString()}`);

  try {
    const pairs = await fetchBasePairs();

    if (!pairs.length) {
      console.log('[Scanner] No pairs fetched, will retry next interval');
      return;
    }

    const tokens = pairs.map(extractPairData);
    console.log(`[Scanner] Processing ${tokens.length} tokens...`);

    const pumps = filterPumps(tokens);
    console.log(`[Scanner] Found ${pumps.length} pump candidates`);

    let alertsSent = 0;
    let skippedDedup = 0;

    for (const pump of pumps) {
      if (wasAlertedRecently(pump.pairAddress)) {
        skippedDedup++;
        console.log(`[Scanner] Skipping $${pump.baseToken.symbol} (already alerted)`);
        continue;
      }

      console.log(`[Scanner] New pump: $${pump.baseToken.symbol}`);
      console.log(`  - Market Cap: $${(pump.marketCap / 1_000_000).toFixed(2)}M`);
      console.log(`  - 6h Change: +${pump.priceChange6h.toFixed(1)}%`);
      console.log(`  - 24h Volume: $${(pump.volume24h / 1_000).toFixed(0)}K`);
      console.log(`  - Signals: ${pump.triggeredSignals.join(', ')}`);

      const sent = await sendTelegramAlert(pump, CONFIG.telegramBotToken, CONFIG.telegramChatId);

      if (sent) {
        recordAlert(pump);
        alertsSent++;
      }

      await new Promise(r => setTimeout(r, 500));
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    const stats = getStats();

    console.log('\n[Scanner] Scan complete:');
    console.log(`  - Duration: ${duration}s`);
    console.log(`  - Pumps found: ${pumps.length}`);
    console.log(`  - Alerts sent: ${alertsSent}`);
    console.log(`  - Skipped (dedup): ${skippedDedup}`);
    console.log(`  - Total alerts (24h): ${stats.last24h}`);
    console.log(`  - Total alerts (7d): ${stats.last7d}`);

  } catch (error) {
    console.error('[Scanner] Error during scan:', error.message);
    console.log(`[Scanner] Will retry in ${CONFIG.retryDelay / 1000}s`);
    setTimeout(scan, CONFIG.retryDelay);
  } finally {
    isScanning = false;
  }
}

async function start() {
  console.log('='.repeat(60));
  console.log('  BASE PUMP SCANNER');
  console.log('='.repeat(60));
  console.log(`  Scan interval: ${CONFIG.scanInterval / 60000} minutes`);
  console.log(`  Telegram configured: ${!!(CONFIG.telegramBotToken && CONFIG.telegramChatId)}`);
  console.log('='.repeat(60));

  if (CONFIG.telegramBotToken && CONFIG.telegramChatId) {
    console.log('\n[Telegram] Testing connection...');
    const test = await testConnection(CONFIG.telegramBotToken, CONFIG.telegramChatId);
    if (test.success) {
      console.log(`[Telegram] Connected as @${test.botName}`);
    } else {
      console.error(`[Telegram] Connection failed: ${test.error}`);
      console.log('[Telegram] Alerts will not be sent until this is fixed');
    }
  } else {
    console.log('\n[Telegram] Not configured - running in monitor mode only');
    console.log('[Telegram] Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID to enable alerts');
  }

  await scan();

  setInterval(scan, CONFIG.scanInterval);

  console.log(`\n[Scanner] Running... Next scan in ${CONFIG.scanInterval / 60000} minutes`);
  console.log('[Scanner] Press Ctrl+C to stop\n');
}

process.on('SIGINT', () => {
  console.log('\n[Scanner] Shutting down...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n[Scanner] Received SIGTERM, shutting down...');
  process.exit(0);
});

start().catch(error => {
  console.error('[Scanner] Fatal error:', error);
  process.exit(1);
});
