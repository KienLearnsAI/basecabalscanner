const TELEGRAM_API = 'https://api.telegram.org/bot';

function formatNumber(num, decimals = 2) {
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(decimals)}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(decimals)}K`;
  }
  return num.toFixed(decimals);
}

function formatPercent(num) {
  const sign = num >= 0 ? '+' : '';
  return `${sign}${num.toFixed(1)}%`;
}

export function formatAlert(token) {
  const {
    baseToken,
    pairAddress,
    marketCap,
    priceChange6h,
    priceChange24h,
    volume24h,
    volumeSpike,
    liquidity,
    url
  } = token;

  const symbol = baseToken.symbol || 'UNKNOWN';
  const tokenAddress = baseToken.address;
  const dexScreenerLink = url || `https://dexscreener.com/base/${pairAddress}`;
  const basescanLink = `https://basescan.org/token/${tokenAddress}`;
  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

  const spikeText = volumeSpike ? ` (${volumeSpike.toFixed(1)}x spike)` : '';

  return `🔥 *PUMP DETECTED: $${symbol}*

💰 Market Cap: $${formatNumber(marketCap)}
📈 6h: ${formatPercent(priceChange6h)} | 24h: ${formatPercent(priceChange24h)}
📊 24h Volume: $${formatNumber(volume24h)}${spikeText}
💧 Liquidity: $${formatNumber(liquidity)}

🔗 [DexScreener](${dexScreenerLink})
🔗 [Basescan](${basescanLink})

Detected: ${timestamp}`;
}

export async function sendTelegramAlert(token, botToken, chatId) {
  if (!botToken || !chatId) {
    console.error('[Telegram] Missing bot token or chat ID');
    return false;
  }

  const message = formatAlert(token);
  const url = `${TELEGRAM_API}${botToken}/sendMessage`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown',
        disable_web_page_preview: false
      })
    });

    const result = await response.json();

    if (!result.ok) {
      console.error('[Telegram] Failed to send message:', result.description);
      return false;
    }

    console.log(`[Telegram] Alert sent for $${token.baseToken.symbol}`);
    return true;
  } catch (error) {
    console.error('[Telegram] Error sending message:', error.message);
    return false;
  }
}

export async function testConnection(botToken, chatId) {
  if (!botToken || !chatId) {
    return { success: false, error: 'Missing bot token or chat ID' };
  }

  const url = `${TELEGRAM_API}${botToken}/getMe`;

  try {
    const response = await fetch(url);
    const result = await response.json();

    if (!result.ok) {
      return { success: false, error: result.description };
    }

    return { success: true, botName: result.result.username };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
