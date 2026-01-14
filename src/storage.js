import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const STORAGE_FILE = join(__dirname, '..', 'data', 'alerts.json');
const DEDUP_WINDOW_MS = 24 * 60 * 60 * 1000;

function ensureDataDir() {
  const dataDir = dirname(STORAGE_FILE);
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }
}

function loadAlerts() {
  try {
    ensureDataDir();
    if (existsSync(STORAGE_FILE)) {
      const data = readFileSync(STORAGE_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('[Storage] Error loading alerts:', error.message);
  }
  return { alerts: [] };
}

function saveAlerts(data) {
  try {
    ensureDataDir();
    writeFileSync(STORAGE_FILE, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('[Storage] Error saving alerts:', error.message);
  }
}

export function wasAlertedRecently(pairAddress) {
  const data = loadAlerts();
  const now = Date.now();

  const existingAlert = data.alerts.find(a => a.pairAddress === pairAddress);

  if (!existingAlert) {
    return false;
  }

  const timeSinceAlert = now - existingAlert.timestamp;
  return timeSinceAlert < DEDUP_WINDOW_MS;
}

export function recordAlert(token) {
  const data = loadAlerts();
  const now = Date.now();

  data.alerts = data.alerts.filter(a => {
    const age = now - a.timestamp;
    return age < DEDUP_WINDOW_MS * 7;
  });

  const existingIndex = data.alerts.findIndex(a => a.pairAddress === token.pairAddress);

  const alertRecord = {
    pairAddress: token.pairAddress,
    symbol: token.baseToken.symbol,
    tokenAddress: token.baseToken.address,
    timestamp: now,
    priceUsd: token.priceUsd,
    marketCap: token.marketCap,
    volume24h: token.volume24h,
    priceChange6h: token.priceChange6h
  };

  if (existingIndex >= 0) {
    data.alerts[existingIndex] = alertRecord;
  } else {
    data.alerts.push(alertRecord);
  }

  saveAlerts(data);
  return alertRecord;
}

export function getAlertHistory(limit = 50) {
  const data = loadAlerts();
  return data.alerts
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, limit);
}

export function getStats() {
  const data = loadAlerts();
  const now = Date.now();

  const last24h = data.alerts.filter(a => now - a.timestamp < DEDUP_WINDOW_MS);
  const last7d = data.alerts.filter(a => now - a.timestamp < DEDUP_WINDOW_MS * 7);

  return {
    total: data.alerts.length,
    last24h: last24h.length,
    last7d: last7d.length
  };
}
