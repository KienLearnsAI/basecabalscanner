const FILTERS = {
  minMarketCap: 500_000,
  maxMarketCap: 50_000_000,
  minLiquidity: 30_000,
  minPriceChange6h: 20,
  minVolume24h: 150_000,
  volumeSpikeMultiplier: 3
};

export function passesBaseFilters(token) {
  const { marketCap, liquidity } = token;

  if (marketCap < FILTERS.minMarketCap || marketCap > FILTERS.maxMarketCap) {
    return false;
  }

  if (liquidity < FILTERS.minLiquidity) {
    return false;
  }

  return true;
}

export function checkPumpSignals(token) {
  const signals = {
    priceChange6h: false,
    volume24h: false,
    volumeSpike: false,
    volumeSpikeValue: null
  };

  if (token.priceChange6h >= FILTERS.minPriceChange6h) {
    signals.priceChange6h = true;
  }

  if (token.volume24h >= FILTERS.minVolume24h) {
    signals.volume24h = true;
  }

  if (token.volumePrevious24h && token.volumePrevious24h > 0) {
    const spike = token.volume24h / token.volumePrevious24h;
    if (spike >= FILTERS.volumeSpikeMultiplier) {
      signals.volumeSpike = true;
      signals.volumeSpikeValue = spike;
    }
  }

  return signals;
}

export function isPumpCandidate(token) {
  if (!passesBaseFilters(token)) {
    return { isPump: false, reason: 'Failed base filters' };
  }

  const signals = checkPumpSignals(token);
  const hasPrevVolume = token.volumePrevious24h && token.volumePrevious24h > 0;

  let triggeredCount = 0;
  const triggeredSignals = [];

  if (signals.priceChange6h) {
    triggeredCount++;
    triggeredSignals.push(`6h price +${token.priceChange6h.toFixed(1)}%`);
  }

  if (signals.volume24h) {
    triggeredCount++;
    triggeredSignals.push(`24h vol $${(token.volume24h / 1000).toFixed(0)}K`);
  }

  if (hasPrevVolume && signals.volumeSpike) {
    triggeredCount++;
    triggeredSignals.push(`${signals.volumeSpikeValue.toFixed(1)}x spike`);
  }

  const requiredSignals = hasPrevVolume ? 2 : 2;

  if (triggeredCount >= requiredSignals) {
    return {
      isPump: true,
      signals: triggeredSignals,
      volumeSpike: signals.volumeSpikeValue
    };
  }

  return {
    isPump: false,
    reason: `Only ${triggeredCount}/${requiredSignals} signals triggered`,
    signals: triggeredSignals
  };
}

export function filterPumps(tokens) {
  const pumps = [];

  for (const token of tokens) {
    const result = isPumpCandidate(token);
    if (result.isPump) {
      pumps.push({
        ...token,
        triggeredSignals: result.signals,
        volumeSpike: result.volumeSpike
      });
    }
  }

  return pumps.sort((a, b) => b.priceChange6h - a.priceChange6h);
}

export { FILTERS };
