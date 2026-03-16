# TradeSignal.AI — Real-Time AI Trading Signal Agent

Powered by Claude AI + Yahoo Finance. Analyzes any US stock/ETF with multi-timeframe technical analysis and returns precise BUY/SELL/HOLD signals with entry, stop-loss, and 3 targets.

## Skills Incorporated
- **technical-analyst**: EMA stack, RSI, MACD, ADX, Bollinger Bands, VWAP
- **edge-signal-aggregator**: Multi-factor confluence scoring
- **vcp-screener**: Volatility Contraction Pattern detection
- **uptrend-analyzer**: Stage 2 analysis, volume confirmation
- **market-environment-analysis**: Bull/Bear/Choppy/Breakout regime
- **macro-regime-detector**: Institutional flow analysis
- **position-sizer**: ATR-based stops, Kelly position sizing
- **market-top-detector**: Distribution vs accumulation

## Deploy to Vercel

### 1. Clone & push to GitHub
```bash
cd trade-signal-agent
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/trade-signal-agent
git push -u origin main
```

### 2. Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) → Import Project
2. Connect your GitHub repo
3. Add environment variable: `ANTHROPIC_API_KEY = your_key_here`
4. Deploy!

## Local Development
```bash
npm install
echo "ANTHROPIC_API_KEY=your_key" > .env.local
npm run dev
# Open http://localhost:3000
```

## API Usage
```bash
curl -X POST https://your-app.vercel.app/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"symbol": "SPY", "timeframe": "15m"}'
```

## Signal Structure
```json
{
  "signal": "BUY",
  "confidence": 82,
  "entry": 589.45,
  "stopLoss": 585.20,
  "target1": 593.70,
  "target2": 597.95,
  "target3": 604.20,
  "riskReward": 2.0,
  "reasoning": ["EMA stack aligned bullishly", "..."],
  "patterns": ["BULLISH_ENGULFING", "VCP_SETUP"],
  "marketRegime": "BULL",
  "session": "US_REGULAR"
}
```
