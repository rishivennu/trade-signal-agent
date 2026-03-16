// ============================================================
// TRADING ENGINE — Core signal generation logic
// Incorporates: Technical Analyst, Edge Signal Aggregator,
// Market Environment Analysis, VCP Screener, Uptrend Analyzer,
// Market Top Detector, and Macro Regime Detector patterns
// from tradermonty/claude-trading-skills
// ============================================================

export interface OHLCV {
  time: number; // unix timestamp
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TechnicalIndicators {
  ema9: number;
  ema21: number;
  ema50: number;
  ema200: number;
  rsi14: number;
  macd: number;
  macdSignal: number;
  macdHist: number;
  atr14: number;
  bbUpper: number;
  bbMiddle: number;
  bbLower: number;
  vwap: number;
  adx: number;
  volume_ratio: number; // current vol / 20-day avg
  pivotHigh: number;
  pivotLow: number;
}

export interface SignalResult {
  signal: 'BUY' | 'SELL' | 'HOLD';
  confidence: number; // 0-100
  entry: number;
  stopLoss: number;
  target1: number;
  target2: number;
  target3: number;
  riskReward: number;
  reasoning: string[];
  patterns: string[];
  timeframe: string;
  session: string;
  timestamp: number;
  technicals: TechnicalIndicators;
  marketRegime: 'BULL' | 'BEAR' | 'CHOPPY' | 'BREAKOUT';
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  positionSize: string; // % of portfolio
}

// --- Pure math helpers ---
export function ema(data: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const result: number[] = [];
  result[0] = data[0];
  for (let i = 1; i < data.length; i++) {
    result[i] = data[i] * k + result[i - 1] * (1 - k);
  }
  return result;
}

export function sma(data: number[], period: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) { result.push(NaN); continue; }
    const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
    result.push(sum / period);
  }
  return result;
}

export function rsi(closes: number[], period = 14): number[] {
  const result: number[] = new Array(period).fill(NaN);
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff; else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  result.push(avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss));
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(diff, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-diff, 0)) / period;
    result.push(avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss));
  }
  return result;
}

export function atr(candles: OHLCV[], period = 14): number[] {
  const trs: number[] = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i++) {
    trs.push(Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close)
    ));
  }
  return sma(trs, period);
}

export function bollingerBands(closes: number[], period = 20, stdMult = 2) {
  const middle = sma(closes, period);
  const upper: number[] = [];
  const lower: number[] = [];
  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) { upper.push(NaN); lower.push(NaN); continue; }
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = middle[i];
    const std = Math.sqrt(slice.reduce((s, v) => s + (v - mean) ** 2, 0) / period);
    upper.push(mean + stdMult * std);
    lower.push(mean - stdMult * std);
  }
  return { upper, middle, lower };
}

export function macd(closes: number[], fast = 12, slow = 26, signal = 9) {
  const fastEma = ema(closes, fast);
  const slowEma = ema(closes, slow);
  const macdLine = fastEma.map((v, i) => v - slowEma[i]);
  const signalLine = ema(macdLine.slice(slow - 1), signal);
  const histogram = macdLine.slice(slow - 1).map((v, i) => v - signalLine[i]);
  return { macd: macdLine, signal: signalLine, histogram };
}

export function vwap(candles: OHLCV[]): number[] {
  let cumTPV = 0, cumVol = 0;
  return candles.map(c => {
    const tp = (c.high + c.low + c.close) / 3;
    cumTPV += tp * c.volume;
    cumVol += c.volume;
    return cumVol > 0 ? cumTPV / cumVol : tp;
  });
}

export function adx(candles: OHLCV[], period = 14): number[] {
  const dxArr: number[] = [];
  const result: number[] = new Array(period * 2).fill(NaN);
  let plusDMSmooth = 0, minusDMSmooth = 0, atrSmooth = 0;
  
  for (let i = 1; i < candles.length; i++) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    const plusDM = upMove > downMove && upMove > 0 ? upMove : 0;
    const minusDM = downMove > upMove && downMove > 0 ? downMove : 0;
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i-1].close),
      Math.abs(candles[i].low - candles[i-1].close)
    );
    if (i <= period) {
      plusDMSmooth += plusDM; minusDMSmooth += minusDM; atrSmooth += tr;
    } else {
      plusDMSmooth = plusDMSmooth - plusDMSmooth / period + plusDM;
      minusDMSmooth = minusDMSmooth - minusDMSmooth / period + minusDM;
      atrSmooth = atrSmooth - atrSmooth / period + tr;
      const plusDI = atrSmooth > 0 ? 100 * plusDMSmooth / atrSmooth : 0;
      const minusDI = atrSmooth > 0 ? 100 * minusDMSmooth / atrSmooth : 0;
      const dx = (plusDI + minusDI) > 0 ? 100 * Math.abs(plusDI - minusDI) / (plusDI + minusDI) : 0;
      dxArr.push(dx);
    }
  }
  const adxArr = sma(dxArr, period);
  return [...result, ...adxArr];
}

// Pivot high/low detection (tradermonty VCP pattern)
export function findPivots(candles: OHLCV[], lookback = 5): { highs: number[], lows: number[] } {
  const highs = candles.map((_, i) => {
    if (i < lookback || i >= candles.length - lookback) return NaN;
    const isHigh = candles.slice(i - lookback, i + lookback + 1).every((c, j) => j === lookback || c.high <= candles[i].high);
    return isHigh ? candles[i].high : NaN;
  });
  const lows = candles.map((_, i) => {
    if (i < lookback || i >= candles.length - lookback) return NaN;
    const isLow = candles.slice(i - lookback, i + lookback + 1).every((c, j) => j === lookback || c.low >= candles[i].low);
    return isLow ? candles[i].low : NaN;
  });
  return { highs, lows };
}

export function computeIndicators(candles: OHLCV[]): TechnicalIndicators {
  const closes = candles.map(c => c.close);
  const volumes = candles.map(c => c.volume);
  const n = candles.length;

  const ema9arr = ema(closes, 9);
  const ema21arr = ema(closes, 21);
  const ema50arr = ema(closes, 50);
  const ema200arr = ema(closes, 200);
  const rsiArr = rsi(closes, 14);
  const atrArr = atr(candles, 14);
  const bb = bollingerBands(closes, 20, 2);
  const macdData = macd(closes);
  const vwapArr = vwap(candles);
  const adxArr = adx(candles, 14);
  const pivots = findPivots(candles, 5);

  const volSma20 = sma(volumes, 20);
  const currentVol = volumes[n - 1];
  const avgVol = volSma20[n - 1] || currentVol;

  const recentHighs = pivots.highs.filter(v => !isNaN(v));
  const recentLows = pivots.lows.filter(v => !isNaN(v));

  return {
    ema9: ema9arr[n - 1],
    ema21: ema21arr[n - 1],
    ema50: ema50arr[n - 1],
    ema200: ema200arr[n - 1],
    rsi14: rsiArr[n - 1],
    macd: macdData.macd[n - 1],
    macdSignal: macdData.signal[macdData.signal.length - 1],
    macdHist: macdData.histogram[macdData.histogram.length - 1],
    atr14: atrArr[n - 1],
    bbUpper: bb.upper[n - 1],
    bbMiddle: bb.middle[n - 1],
    bbLower: bb.lower[n - 1],
    vwap: vwapArr[n - 1],
    adx: adxArr[adxArr.length - 1] || 25,
    volume_ratio: avgVol > 0 ? currentVol / avgVol : 1,
    pivotHigh: recentHighs[recentHighs.length - 1] || candles[n - 1].high,
    pivotLow: recentLows[recentLows.length - 1] || candles[n - 1].low,
  };
}

// Detect market regime (from macro-regime-detector + market-environment-analysis skills)
export function detectRegime(ind: TechnicalIndicators, candle: OHLCV): 'BULL' | 'BEAR' | 'CHOPPY' | 'BREAKOUT' {
  const price = candle.close;
  const bullScore =
    (price > ind.ema50 ? 1 : 0) +
    (price > ind.ema200 ? 1 : 0) +
    (ind.ema9 > ind.ema21 ? 1 : 0) +
    (ind.ema21 > ind.ema50 ? 1 : 0) +
    (ind.adx > 25 ? 1 : 0);
  const bearScore =
    (price < ind.ema50 ? 1 : 0) +
    (price < ind.ema200 ? 1 : 0) +
    (ind.ema9 < ind.ema21 ? 1 : 0) +
    (ind.ema21 < ind.ema50 ? 1 : 0);

  if (ind.volume_ratio > 2.0 && price > ind.bbUpper) return 'BREAKOUT';
  if (bullScore >= 4) return 'BULL';
  if (bearScore >= 3) return 'BEAR';
  return 'CHOPPY';
}

// Pattern detection (VCP, flags, engulfing etc.)
export function detectPatterns(candles: OHLCV[], ind: TechnicalIndicators): string[] {
  const patterns: string[] = [];
  const n = candles.length;
  const c = candles[n - 1];
  const prev = candles[n - 2];
  const prev2 = candles[n - 3];

  // Bullish engulfing
  if (prev.close < prev.open && c.close > c.open && c.close > prev.open && c.open < prev.close) {
    patterns.push('BULLISH_ENGULFING');
  }
  // Bearish engulfing
  if (prev.close > prev.open && c.close < c.open && c.close < prev.open && c.open > prev.close) {
    patterns.push('BEARISH_ENGULFING');
  }
  // Hammer
  const bodySize = Math.abs(c.close - c.open);
  const lowerWick = Math.min(c.close, c.open) - c.low;
  const upperWick = c.high - Math.max(c.close, c.open);
  if (lowerWick > bodySize * 2 && upperWick < bodySize * 0.5) patterns.push('HAMMER');
  if (upperWick > bodySize * 2 && lowerWick < bodySize * 0.5) patterns.push('SHOOTING_STAR');

  // Doji
  if (bodySize < (c.high - c.low) * 0.1) patterns.push('DOJI');

  // VCP-style volatility contraction (from vcp-screener skill)
  const last5 = candles.slice(n - 5, n);
  const ranges = last5.map(c => c.high - c.low);
  const isContracting = ranges[4] < ranges[0] * 0.7;
  if (isContracting && ind.volume_ratio < 0.8) patterns.push('VCP_SETUP');

  // Golden cross / death cross
  if (ind.ema9 > ind.ema21 && prev?.close) patterns.push('BULL_CROSS_9_21');
  if (ind.ema50 > ind.ema200) patterns.push('GOLDEN_CROSS');
  if (ind.ema50 < ind.ema200) patterns.push('DEATH_CROSS');

  // VWAP bounce
  if (Math.abs(c.close - ind.vwap) / ind.vwap < 0.002) patterns.push('VWAP_TOUCH');

  // Oversold bounce
  if (ind.rsi14 < 32 && c.close > prev.close) patterns.push('OVERSOLD_BOUNCE');
  if (ind.rsi14 > 68 && c.close < prev.close) patterns.push('OVERBOUGHT_REJECTION');

  // BB squeeze (from uptrend-analyzer skill)
  const bbWidth = (ind.bbUpper - ind.bbLower) / ind.bbMiddle;
  if (bbWidth < 0.02) patterns.push('BB_SQUEEZE');

  // MACD crossover
  if (ind.macdHist > 0 && prev2) patterns.push('MACD_BULLISH');
  if (ind.macdHist < 0 && prev2) patterns.push('MACD_BEARISH');

  return patterns;
}

// Core signal logic — multi-factor scoring (edge-signal-aggregator pattern)
export function generateSignal(candles: OHLCV[], timeframe: string): Omit<SignalResult, 'reasoning' | 'session'> {
  const ind = computeIndicators(candles);
  const n = candles.length;
  const c = candles[n - 1];
  const regime = detectRegime(ind, c);
  const patterns = detectPatterns(candles, ind);
  const price = c.close;

  let bullScore = 0;
  let bearScore = 0;
  const signals: string[] = [];

  // === TREND ALIGNMENT (40% weight) ===
  if (price > ind.ema9) { bullScore += 5; }
  if (price > ind.ema21) { bullScore += 7; }
  if (price > ind.ema50) { bullScore += 10; }
  if (price > ind.ema200) { bullScore += 8; }
  if (price < ind.ema9) { bearScore += 5; }
  if (price < ind.ema21) { bearScore += 7; }
  if (price < ind.ema50) { bearScore += 10; }
  if (price < ind.ema200) { bearScore += 8; }

  // === MOMENTUM (30% weight) ===
  if (ind.rsi14 > 50 && ind.rsi14 < 70) { bullScore += 8; signals.push('RSI bullish zone'); }
  if (ind.rsi14 < 50 && ind.rsi14 > 30) { bearScore += 8; signals.push('RSI bearish zone'); }
  if (ind.rsi14 < 30) { bullScore += 12; signals.push('RSI oversold reversal'); }
  if (ind.rsi14 > 70) { bearScore += 12; signals.push('RSI overbought rejection'); }
  if (ind.macdHist > 0) { bullScore += 7; signals.push('MACD positive'); }
  if (ind.macdHist < 0) { bearScore += 7; signals.push('MACD negative'); }

  // === VOLUME CONFIRMATION (15% weight) ===
  if (ind.volume_ratio > 1.5 && c.close > c.open) { bullScore += 10; signals.push('Volume surge on up candle'); }
  if (ind.volume_ratio > 1.5 && c.close < c.open) { bearScore += 10; signals.push('Volume surge on down candle'); }

  // === PATTERNS (15% weight) ===
  if (patterns.includes('BULLISH_ENGULFING')) { bullScore += 12; }
  if (patterns.includes('BEARISH_ENGULFING')) { bearScore += 12; }
  if (patterns.includes('HAMMER')) { bullScore += 8; }
  if (patterns.includes('SHOOTING_STAR')) { bearScore += 8; }
  if (patterns.includes('VCP_SETUP')) { bullScore += 6; }
  if (patterns.includes('OVERSOLD_BOUNCE')) { bullScore += 8; }
  if (patterns.includes('OVERBOUGHT_REJECTION')) { bearScore += 8; }
  if (patterns.includes('VWAP_TOUCH') && c.close > c.open) { bullScore += 5; }
  if (patterns.includes('BB_SQUEEZE')) { bullScore += 3; signals.push('BB squeeze: volatility expansion likely'); }

  // === ADX TREND STRENGTH ===
  const adxStrength = Math.min(ind.adx / 50, 1);

  const totalScore = bullScore + bearScore || 1;
  const rawBullPct = bullScore / totalScore;
  
  // Regime filter (macro-regime-detector logic)
  let regimeBoost = 1.0;
  if (regime === 'BULL') regimeBoost = 1.15;
  if (regime === 'BEAR') regimeBoost = 0.85;

  const adjustedBull = Math.min(rawBullPct * regimeBoost, 1);

  let signal: 'BUY' | 'SELL' | 'HOLD';
  let confidence: number;

  if (adjustedBull > 0.62) {
    signal = 'BUY';
    confidence = Math.round(50 + adjustedBull * 50 * adxStrength);
  } else if (adjustedBull < 0.38) {
    signal = 'SELL';
    confidence = Math.round(50 + (1 - adjustedBull) * 50 * adxStrength);
  } else {
    signal = 'HOLD';
    confidence = Math.round(40 + Math.abs(adjustedBull - 0.5) * 80);
  }

  confidence = Math.min(Math.max(confidence, 30), 95);

  // Risk management (position-sizer + technical-analyst patterns)
  const atrValue = ind.atr14 || price * 0.01;
  let entry = price;
  let stopLoss: number, target1: number, target2: number, target3: number;

  if (signal === 'BUY') {
    stopLoss = Math.max(entry - atrValue * 1.5, ind.pivotLow * 0.998);
    target1 = entry + atrValue * 1.5;
    target2 = entry + atrValue * 3.0;
    target3 = entry + atrValue * 5.0;
  } else if (signal === 'SELL') {
    stopLoss = Math.min(entry + atrValue * 1.5, ind.pivotHigh * 1.002);
    target1 = entry - atrValue * 1.5;
    target2 = entry - atrValue * 3.0;
    target3 = entry - atrValue * 5.0;
  } else {
    stopLoss = entry - atrValue * 1.0;
    target1 = entry + atrValue * 1.0;
    target2 = entry + atrValue * 2.0;
    target3 = entry + atrValue * 3.0;
  }

  const riskReward = Math.abs((target2 - entry) / (entry - stopLoss));

  // Position sizing (Kelly-lite based on confidence)
  const kellyFraction = (confidence / 100) * 0.5; // half-Kelly for safety
  const positionSize = `${Math.min(Math.round(kellyFraction * 100), 10)}%`;

  const urgency = confidence > 78 ? 'HIGH' : confidence > 60 ? 'MEDIUM' : 'LOW';

  return {
    signal,
    confidence,
    entry: +entry.toFixed(2),
    stopLoss: +stopLoss.toFixed(2),
    target1: +target1.toFixed(2),
    target2: +target2.toFixed(2),
    target3: +target3.toFixed(2),
    riskReward: +riskReward.toFixed(2),
    patterns,
    timeframe,
    timestamp: Date.now(),
    technicals: ind,
    marketRegime: regime,
    urgency,
    positionSize,
  };
}

// Session detector
export function getSession(): string {
  const now = new Date();
  const utcHour = now.getUTCHours();
  const utcMin = now.getUTCMinutes();
  const utcTime = utcHour + utcMin / 60;

  // US Pre-market: 9:00 UTC (4am ET) - 13:30 UTC (9:30am ET)
  if (utcTime >= 9 && utcTime < 13.5) return 'US_PREMARKET';
  // US Regular: 13:30 UTC (9:30am ET) - 20:00 UTC (4pm ET)
  if (utcTime >= 13.5 && utcTime < 20) return 'US_REGULAR';
  // US After-hours: 20:00 UTC - 21:00 UTC
  if (utcTime >= 20 && utcTime < 21) return 'US_AFTERHOURS';
  // London: 8:00 - 16:30 UTC
  if (utcTime >= 8 && utcTime < 16.5) return 'LONDON';
  // Asian: 0:00 - 8:00 UTC  
  if (utcTime < 8) return 'ASIAN';
  return 'OFF_HOURS';
}

