import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';
import { generateSignal, getSession, computeIndicators, detectPatterns, detectRegime, OHLCV } from '@/lib/trading-engine';

const client = new Anthropic();

async function fetchOHLCV(symbol: string, interval: string): Promise<OHLCV[]> {
  const intervalMap: Record<string, string> = {
    '1m': '1m', '5m': '5m', '15m': '15m', '1h': '60m', '4h': '1h', 'd': '1d'
  };
  const rangeMap: Record<string, string> = {
    '1m': '1d', '5m': '5d', '15m': '10d', '1h': '60d', '4h': '60d', 'd': '1y'
  };
  const yInterval = intervalMap[interval] || '5m';
  const yRange = rangeMap[interval] || '5d';

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${yInterval}&range=${yRange}&includePrePost=true`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, next: { revalidate: 30 } });
  if (!res.ok) throw new Error(`Yahoo Finance error: ${res.status} for ${symbol}`);
  const data = await res.json();
  const result = data?.chart?.result?.[0];
  if (!result) throw new Error('No data returned for ' + symbol);
  const timestamps: number[] = result.timestamp || [];
  const quote = result.indicators?.quote?.[0] || {};
  const candles: OHLCV[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    if (quote.open?.[i] && quote.high?.[i] && quote.low?.[i] && quote.close?.[i]) {
      candles.push({ time: timestamps[i], open: quote.open[i], high: quote.high[i], low: quote.low[i], close: quote.close[i], volume: quote.volume?.[i] || 0 });
    }
  }
  return candles;
}

function buildSystemPrompt(): string {
  return `You are an elite AI trading signal agent trained on:
- Technical Analyst: Multi-timeframe EMA stack, S/R, price action patterns
- Edge Signal Aggregator: Multi-factor confluence scoring (Trend 40%, Momentum 30%, Volume 15%, Pattern 15%)
- VCP Screener: Volatility Contraction Pattern (Mark Minervini method)
- Uptrend Analyzer: Stage 2 analysis, volume expansion confirmation
- Market Environment Analysis: Bull/Bear/Choppy/Breakout regime detection
- Macro Regime Detector: Institutional vs retail flow distinction
- Position Sizer: ATR-based stops, Kelly position sizing
- Market Top Detector: Distribution vs accumulation detection

CORE RULES:
1. NEVER give BUY signal when price is below 200 EMA in a BEAR regime
2. NEVER give SELL signal in confirmed Stage 2 uptrend without distribution signs
3. Require 3+ factor confluence for HIGH confidence (>75%)
4. Confidence < 55% = HOLD (insufficient confluence)
5. Always use ATR-based stops (1.5x ATR from entry)
6. Minimum 2:1 R:R for any trade
7. US Regular Session (9:30-4pm ET) = highest signal reliability
8. Respond ONLY with the exact JSON format requested, no other text`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { symbol, timeframe = '15m' } = body;
    if (!symbol) return NextResponse.json({ error: 'Symbol required' }, { status: 400 });

    const higherTF = timeframe === '1m' ? '5m' : timeframe === '5m' ? '15m' : timeframe === '15m' ? '1h' : timeframe === '1h' ? '4h' : 'd';

    const [tf1Candles, tf2Candles] = await Promise.all([
      fetchOHLCV(symbol, timeframe),
      fetchOHLCV(symbol, higherTF),
    ]);

    if (tf1Candles.length < 50) return NextResponse.json({ error: 'Insufficient data — try a longer timeframe or check the symbol' }, { status: 422 });

    const primarySignal = generateSignal(tf1Candles, timeframe);
    const session = getSession();
    const htfInd = computeIndicators(tf2Candles);
    const lastHtf = tf2Candles[tf2Candles.length - 1];
    const htfRegime = detectRegime(htfInd, lastHtf);
    const htfPatterns = detectPatterns(tf2Candles, htfInd);
    const ind = primarySignal.technicals;
    const lastCandle = tf1Candles[tf1Candles.length - 1];

    const context = `SYMBOL: ${symbol.toUpperCase()} | TF: ${timeframe} | SESSION: ${session}
PRICE: ${lastCandle.close.toFixed(2)} | O:${lastCandle.open.toFixed(2)} H:${lastCandle.high.toFixed(2)} L:${lastCandle.low.toFixed(2)}
EMA9:${ind.ema9.toFixed(2)} EMA21:${ind.ema21.toFixed(2)} EMA50:${ind.ema50.toFixed(2)} EMA200:${ind.ema200.toFixed(2)}
RSI:${ind.rsi14.toFixed(1)} MACD_HIST:${ind.macdHist.toFixed(4)} ADX:${ind.adx.toFixed(1)} VOL_RATIO:${ind.volume_ratio.toFixed(2)}x
ATR:${ind.atr14.toFixed(2)} BB:${ind.bbUpper.toFixed(2)}/${ind.bbMiddle.toFixed(2)}/${ind.bbLower.toFixed(2)} VWAP:${ind.vwap.toFixed(2)}
PATTERNS: ${primarySignal.patterns.join(', ') || 'NONE'}
REGIME: ${primarySignal.marketRegime} | HTF_REGIME: ${htfRegime} | HTF_PATTERNS: ${htfPatterns.slice(0,3).join(', ')||'NONE'}
ALG_SIGNAL: ${primarySignal.signal} @ ${primarySignal.confidence}% | STOP:${primarySignal.stopLoss} | T1:${primarySignal.target1} T2:${primarySignal.target2} T3:${primarySignal.target3}`;

    const aiRes = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system: buildSystemPrompt(),
      messages: [{ role: 'user', content: `Analyze and return ONLY valid JSON (no markdown):\n${context}\n\nReturn: {"signal":"BUY"|"SELL"|"HOLD","confidence":0-100,"entry":number,"stopLoss":number,"target1":number,"target2":number,"target3":number,"riskReward":number,"reasoning":["string","string","string"],"keyRisk":"string","tradeType":"MOMENTUM"|"REVERSAL"|"BREAKOUT"|"MEAN_REVERSION","urgency":"HIGH"|"MEDIUM"|"LOW","sessionNote":"string"}` }]
    });

    const rawText = aiRes.content[0].type === 'text' ? aiRes.content[0].text : '{}';
    let ai: Record<string, unknown> = {};
    try { ai = JSON.parse(rawText.replace(/```json|```/g, '').trim()); } catch { ai = {}; }

    return NextResponse.json({
      symbol: symbol.toUpperCase(),
      timeframe,
      session,
      signal: (ai.signal as string) || primarySignal.signal,
      confidence: (ai.confidence as number) || primarySignal.confidence,
      entry: (ai.entry as number) || primarySignal.entry,
      stopLoss: (ai.stopLoss as number) || primarySignal.stopLoss,
      target1: (ai.target1 as number) || primarySignal.target1,
      target2: (ai.target2 as number) || primarySignal.target2,
      target3: (ai.target3 as number) || primarySignal.target3,
      riskReward: (ai.riskReward as number) || primarySignal.riskReward,
      reasoning: (ai.reasoning as string[]) || [],
      keyRisk: (ai.keyRisk as string) || '',
      tradeType: (ai.tradeType as string) || 'MOMENTUM',
      urgency: (ai.urgency as string) || primarySignal.urgency,
      sessionNote: (ai.sessionNote as string) || '',
      patterns: primarySignal.patterns,
      marketRegime: primarySignal.marketRegime,
      htfRegime,
      positionSize: primarySignal.positionSize,
      technicals: ind,
      candleData: tf1Candles.slice(-100),
      timestamp: Date.now(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Analysis failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
