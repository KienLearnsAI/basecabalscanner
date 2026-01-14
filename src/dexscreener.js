const BASE_URL = 'https://api.dexscreener.com';
const RETRY_DELAY = 5 * 60 * 1000;
const MAX_RETRIES = 3;

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, retries = MAX_RETRIES) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url);

      if (response.status === 429) {
        console.log(`[DexScreener] Rate limited, waiting ${RETRY_DELAY / 1000}s before retry ${i + 1}/${retries}`);
        await sleep(RETRY_DELAY);
        continue;
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`[DexScreener] Fetch error (attempt ${i + 1}/${retries}):`, error.message);
      if (i < retries - 1) {
        await sleep(5000);
      }
    }
  }
  return null;
}

export async function fetchBasePairs() {
  console.log('[DexScreener] Fetching Base chain pairs...');

  const allPairs = [];
  const seenPairs = new Set();

  // Fetch from token boosts (trending tokens)
  const boosts = await fetchWithRetry(`${BASE_URL}/token-boosts/latest/v1`);
  if (boosts && Array.isArray(boosts)) {
    const baseTokens = boosts
      .filter(t => t.chainId === 'base' && t.tokenAddress)
      .map(t => t.tokenAddress);

    if (baseTokens.length > 0) {
      const tokenPairs = await fetchTokensByAddresses(baseTokens);
      for (const pair of tokenPairs) {
        if (!seenPairs.has(pair.pairAddress)) {
          seenPairs.add(pair.pairAddress);
          allPairs.push(pair);
        }
      }
    }
    console.log(`[DexScreener] Found ${allPairs.length} pairs from boosts`);
  }

  // Fetch from search queries for Base DEXes and trending terms
  const searchQueries = [
    'base', 'uniswap base', 'aerodrome', 'baseswap',
    'base meme', 'base ai', 'base degen', 'brett', 'toshi',
    'base chain', 'coinbase', 'base token'
  ];

  for (const query of searchQueries) {
    await sleep(500);
    const searchData = await fetchWithRetry(`${BASE_URL}/latest/dex/search?q=${encodeURIComponent(query)}`);

    if (searchData && searchData.pairs) {
      const basePairs = searchData.pairs.filter(p => p.chainId === 'base');
      for (const pair of basePairs) {
        if (!seenPairs.has(pair.pairAddress)) {
          seenPairs.add(pair.pairAddress);
          allPairs.push(pair);
        }
      }
    }
  }

  // Fetch top tokens by profile
  const profiles = await fetchWithRetry(`${BASE_URL}/token-profiles/latest/v1`);
  if (profiles && Array.isArray(profiles)) {
    const baseTokens = profiles
      .filter(t => t.chainId === 'base' && t.tokenAddress)
      .map(t => t.tokenAddress);

    if (baseTokens.length > 0) {
      const tokenPairs = await fetchTokensByAddresses(baseTokens.slice(0, 30));
      for (const pair of tokenPairs) {
        if (!seenPairs.has(pair.pairAddress)) {
          seenPairs.add(pair.pairAddress);
          allPairs.push(pair);
        }
      }
    }
  }

  console.log(`[DexScreener] Total unique pairs fetched: ${allPairs.length}`);
  return allPairs;
}

export async function fetchTokensByAddresses(addresses) {
  if (!addresses.length) return [];

  const allPairs = [];
  const chunks = [];

  for (let i = 0; i < addresses.length; i += 30) {
    chunks.push(addresses.slice(i, i + 30));
  }

  for (const chunk of chunks) {
    const addressList = chunk.join(',');
    const data = await fetchWithRetry(`${BASE_URL}/tokens/v1/base/${addressList}`);

    if (data && Array.isArray(data)) {
      allPairs.push(...data);
    }

    if (chunks.length > 1) {
      await sleep(1000);
    }
  }

  return allPairs;
}

export function extractPairData(pair) {
  return {
    pairAddress: pair.pairAddress,
    baseToken: {
      address: pair.baseToken?.address,
      symbol: pair.baseToken?.symbol,
      name: pair.baseToken?.name
    },
    priceUsd: parseFloat(pair.priceUsd) || 0,
    volume24h: pair.volume?.h24 || 0,
    volumePrevious24h: pair.volume?.h24Previous || null,
    priceChange6h: pair.priceChange?.h6 || 0,
    priceChange24h: pair.priceChange?.h24 || 0,
    liquidity: pair.liquidity?.usd || 0,
    fdv: pair.fdv || 0,
    marketCap: pair.marketCap || pair.fdv || 0,
    dexId: pair.dexId,
    url: pair.url
  };
}
