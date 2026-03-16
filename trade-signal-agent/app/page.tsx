'use client';
import { useState, useCallback, useEffect } from 'react';

interface Technicals {
  ema9: number; ema21: number; ema50: number; ema200: number;
  rsi14: number; macd: number; macdSignal: number; macdHist: number;
  atr14: number; bbUpper: number; bbMiddle: number; bbLower: number;
  vwap: number; adx: number; volume_ratio: number;
}

interface SignalData {
  symbol: string; timeframe: string; session: string;
  signal: 'BUY' | 'SELL' | 'HOLD';
  confidence: number; entry: number; stopLoss: number;
  target1: number; target2: number; target3: number;
  riskReward: number; reasoning: string[]; keyRisk: string;
  tradeType: string; urgency: string; sessionNote: string;
  patterns: string[]; marketRegime: string; htfRegime: string;
  positionSize: string; technicals: Technicals;
  candleData: Array<{ time: number; open: number; high: number; low: number; close: number; volume: number }>;
  timestamp: number; error?: string;
}

const POPULAR_SYMBOLS = [
  { label: 'SPY', name: 'S&P 500 ETF' }, { label: 'QQQ', name: 'NASDAQ ETF' },
  { label: 'AAPL', name: 'Apple' }, { label: 'NVDA', name: 'NVIDIA' },
  { label: 'TSLA', name: 'Tesla' }, { label: 'MSFT', name: 'Microsoft' },
  { label: 'AMD', name: 'AMD' }, { label: 'META', name: 'Meta' },
  { label: 'AMZN', name: 'Amazon' }, { label: 'GOOGL', name: 'Alphabet' },
];

const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h', 'd'];

export default function TradingDashboard() {
  const [symbol, setSymbol] = useState('SPY');
  const [timeframe, setTimeframe] = useState('15m');
  const [loading, setLoading] = useState(false);
  const [signal, setSignal] = useState<SignalData | null>(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<SignalData[]>([]);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [ticker, setTicker] = useState('');

  const analyze = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol, timeframe }),
      });
      const data = await res.json();
      if (data.error) { setError(data.error); return; }
      setSignal(data);
      setHistory(prev => [data, ...prev].slice(0, 20));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connection error');
    } finally {
      setLoading(false);
    }
  }, [symbol, timeframe]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(analyze, 60000);
    return () => clearInterval(id);
  }, [autoRefresh, analyze]);

  const signalColor = signal?.signal === 'BUY' ? '#00FF94' : signal?.signal === 'SELL' ? '#FF3D5A' : '#FFD700';
  const signalClass = signal?.signal === 'BUY' ? 'signal-buy' : signal?.signal === 'SELL' ? 'signal-sell' : 'signal-hold';
  const signalGlow = signal?.signal === 'BUY' ? 'glow-green' : signal?.signal === 'SELL' ? 'glow-red' : 'glow-yellow';

  return (
    <div style={{ background: '#060A0F', minHeight: '100vh', fontFamily: "'JetBrains Mono', monospace", color: '#E2E8F0' }}>
      {/* Header */}
      <div style={{ background: '#0D1421', borderBottom: '1px solid #1A2535', padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#00FF94', boxShadow: '0 0 8px #00FF94' }} />
          <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 800, letterSpacing: '-0.5px', color: '#E2E8F0' }}>
            TRADE<span style={{ color: '#00FF94' }}>SIGNAL</span>.AI
          </span>
        </div>
        <div style={{ display: 'flex', gap: 16, fontSize: 11, color: '#4A5568' }}>
          <span>POWERED BY CLAUDE AI</span>
          <span style={{ color: '#1A2535' }}>|</span>
          <span>{new Date().toLocaleTimeString('en-US', { hour12: false })}</span>
        </div>
      </div>

      {/* Ticker bar */}
      <div style={{ background: '#080E18', borderBottom: '1px solid #1A2535', padding: '8px 24px', fontSize: 11, color: '#4A5568', display: 'flex', gap: 24, overflowX: 'auto' }}>
        {POPULAR_SYMBOLS.map(s => (
          <button key={s.label} onClick={() => setSymbol(s.label)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: symbol === s.label ? '#00FF94' : '#4A5568', padding: '2px 8px', borderRadius: 4, transition: 'color 0.2s', whiteSpace: 'nowrap', fontFamily: 'inherit', fontSize: 11 }}>
            {s.label}
          </button>
        ))}
      </div>

      <div style={{ maxWidth: 1400, margin: '0 auto', padding: '24px 24px' }}>
        
        {/* Control Panel */}
        <div style={{ background: '#0D1421', border: '1px solid #1A2535', borderRadius: 12, padding: 20, marginBottom: 24, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 160 }}>
            <div style={{ fontSize: 10, color: '#4A5568', marginBottom: 6, letterSpacing: 1 }}>SYMBOL</div>
            <input value={symbol} onChange={e => setSymbol(e.target.value.toUpperCase())}
              placeholder="e.g. AAPL, SPY, QQQ"
              style={{ width: '100%', background: '#060A0F', border: '1px solid #1A2535', borderRadius: 6, padding: '10px 12px', color: '#E2E8F0', fontFamily: 'inherit', fontSize: 14, outline: 'none' }}
              onFocus={e => e.target.style.borderColor = '#00FF94'}
              onBlur={e => e.target.style.borderColor = '#1A2535'} />
          </div>
          <div>
            <div style={{ fontSize: 10, color: '#4A5568', marginBottom: 6, letterSpacing: 1 }}>TIMEFRAME</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {TIMEFRAMES.map(tf => (
                <button key={tf} onClick={() => setTimeframe(tf)}
                  style={{ padding: '10px 14px', background: timeframe === tf ? 'rgba(0,255,148,0.1)' : '#060A0F', border: `1px solid ${timeframe === tf ? '#00FF94' : '#1A2535'}`, borderRadius: 6, color: timeframe === tf ? '#00FF94' : '#4A5568', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, transition: 'all 0.2s' }}>
                  {tf}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
            <button onClick={analyze} disabled={loading}
              style={{ padding: '10px 28px', background: loading ? '#1A2535' : 'linear-gradient(135deg, #00FF94, #00CC75)', border: 'none', borderRadius: 8, color: loading ? '#4A5568' : '#060A0F', fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer', fontFamily: 'inherit', fontSize: 13, letterSpacing: 1, transition: 'all 0.2s', boxShadow: loading ? 'none' : '0 0 20px rgba(0,255,148,0.3)' }}>
              {loading ? 'ANALYZING...' : '⚡ ANALYZE'}
            </button>
            <button onClick={() => setAutoRefresh(v => !v)}
              style={{ padding: '10px 16px', background: autoRefresh ? 'rgba(0,191,255,0.1)' : '#060A0F', border: `1px solid ${autoRefresh ? '#00BFFF' : '#1A2535'}`, borderRadius: 8, color: autoRefresh ? '#00BFFF' : '#4A5568', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12 }}>
              {autoRefresh ? '⏸ AUTO ON' : '▶ AUTO OFF'}
            </button>
          </div>
        </div>

        {error && (
          <div style={{ background: 'rgba(255,61,90,0.08)', border: '1px solid rgba(255,61,90,0.25)', borderRadius: 8, padding: '12px 16px', marginBottom: 24, color: '#FF3D5A', fontSize: 13 }}>
            ⚠ {error}
          </div>
        )}

        {loading && (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 48, height: 48, border: '2px solid #1A2535', borderTop: '2px solid #00FF94', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
              <div style={{ color: '#4A5568', fontSize: 12, letterSpacing: 2 }}>COMPUTING SIGNALS...</div>
            </div>
          </div>
        )}

        {signal && !loading && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            
            {/* MAIN SIGNAL CARD */}
            <div className={`${signalClass} ${signalGlow}`} style={{ borderRadius: 16, padding: 28, gridColumn: '1 / -1' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
                <div>
                  <div style={{ fontSize: 11, color: '#4A5568', letterSpacing: 2, marginBottom: 8 }}>
                    {signal.symbol} · {signal.timeframe.toUpperCase()} · {signal.session}
                  </div>
                  <div style={{ fontSize: 64, fontWeight: 900, fontFamily: "'Syne', sans-serif", color: signalColor, lineHeight: 1, letterSpacing: -2 }}>
                    {signal.signal}
                  </div>
                  <div style={{ marginTop: 8, fontSize: 13, color: '#64748B' }}>
                    {signal.tradeType} · {signal.marketRegime} REGIME
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: '#4A5568', letterSpacing: 1, marginBottom: 4 }}>CONFIDENCE</div>
                  <div style={{ fontSize: 48, fontWeight: 800, color: signalColor, fontFamily: "'Syne', sans-serif" }}>
                    {signal.confidence}<span style={{ fontSize: 24 }}>%</span>
                  </div>
                  <div style={{ width: 120, height: 4, background: '#1A2535', borderRadius: 2, marginTop: 8, marginLeft: 'auto' }}>
                    <div style={{ width: `${signal.confidence}%`, height: '100%', background: signalColor, borderRadius: 2, transition: 'width 1s ease-out' }} />
                  </div>
                  <div style={{ marginTop: 6, fontSize: 11, color: signalColor }}>
                    {signal.urgency === 'HIGH' ? '🔥 HIGH URGENCY' : signal.urgency === 'MEDIUM' ? '⚡ MEDIUM' : '⏳ LOW'}
                  </div>
                </div>
              </div>

              {/* Level Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, marginTop: 24 }}>
                {[
                  { label: 'ENTRY', value: signal.entry, color: '#E2E8F0' },
                  { label: 'STOP LOSS', value: signal.stopLoss, color: '#FF3D5A' },
                  { label: 'TARGET 1', value: signal.target1, color: '#00FF94' },
                  { label: 'TARGET 2', value: signal.target2, color: '#00FF94' },
                  { label: 'TARGET 3', value: signal.target3, color: '#00BFFF' },
                ].map(item => (
                  <div key={item.label} style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 8, padding: '12px 14px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ fontSize: 9, color: '#4A5568', letterSpacing: 1.5, marginBottom: 6 }}>{item.label}</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: item.color, letterSpacing: -0.5 }}>
                      ${item.value.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Meta row */}
              <div style={{ display: 'flex', gap: 20, marginTop: 16, flexWrap: 'wrap' }}>
                <div style={{ fontSize: 12, color: '#4A5568' }}>
                  R:R — <span style={{ color: signal.riskReward >= 2 ? '#00FF94' : '#FFD700' }}>{signal.riskReward}:1</span>
                </div>
                <div style={{ fontSize: 12, color: '#4A5568' }}>
                  SIZE — <span style={{ color: '#E2E8F0' }}>{signal.positionSize}</span>
                </div>
                <div style={{ fontSize: 12, color: '#4A5568' }}>
                  HTF — <span style={{ color: signal.htfRegime === 'BULL' ? '#00FF94' : signal.htfRegime === 'BEAR' ? '#FF3D5A' : '#FFD700' }}>{signal.htfRegime}</span>
                </div>
                {signal.sessionNote && (
                  <div style={{ fontSize: 12, color: '#4A5568' }}>📍 {signal.sessionNote}</div>
                )}
              </div>
            </div>

            {/* REASONING */}
            <div style={{ background: '#0D1421', border: '1px solid #1A2535', borderRadius: 12, padding: 20 }}>
              <div style={{ fontSize: 10, color: '#4A5568', letterSpacing: 2, marginBottom: 16 }}>AI REASONING</div>
              {signal.reasoning.map((r, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 12, alignItems: 'flex-start' }}>
                  <span style={{ color: signalColor, fontSize: 12, flexShrink: 0 }}>
                    {i === 0 ? '▸' : i === 1 ? '▸' : '▸'}
                  </span>
                  <span style={{ fontSize: 12, color: '#94A3B8', lineHeight: 1.6 }}>{r}</span>
                </div>
              ))}
              {signal.keyRisk && (
                <div style={{ marginTop: 16, padding: '10px 12px', background: 'rgba(255,61,90,0.06)', border: '1px solid rgba(255,61,90,0.15)', borderRadius: 6 }}>
                  <span style={{ fontSize: 10, color: '#FF3D5A', letterSpacing: 1 }}>⚠ KEY RISK: </span>
                  <span style={{ fontSize: 12, color: '#94A3B8' }}>{signal.keyRisk}</span>
                </div>
              )}
            </div>

            {/* TECHNICALS */}
            <div style={{ background: '#0D1421', border: '1px solid #1A2535', borderRadius: 12, padding: 20 }}>
              <div style={{ fontSize: 10, color: '#4A5568', letterSpacing: 2, marginBottom: 16 }}>TECHNICALS</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {[
                  { label: 'RSI(14)', value: signal.technicals.rsi14.toFixed(1), alert: signal.technicals.rsi14 > 70 || signal.technicals.rsi14 < 30 },
                  { label: 'ADX(14)', value: signal.technicals.adx.toFixed(1), alert: signal.technicals.adx < 20 },
                  { label: 'MACD HIST', value: signal.technicals.macdHist.toFixed(4), alert: false },
                  { label: 'VOL RATIO', value: `${signal.technicals.volume_ratio.toFixed(2)}x`, alert: signal.technicals.volume_ratio < 0.5 },
                  { label: 'EMA 9', value: signal.technicals.ema9.toFixed(2), alert: false },
                  { label: 'EMA 21', value: signal.technicals.ema21.toFixed(2), alert: false },
                  { label: 'EMA 50', value: signal.technicals.ema50.toFixed(2), alert: false },
                  { label: 'EMA 200', value: signal.technicals.ema200.toFixed(2), alert: false },
                  { label: 'ATR(14)', value: signal.technicals.atr14.toFixed(2), alert: false },
                  { label: 'VWAP', value: signal.technicals.vwap.toFixed(2), alert: false },
                ].map(item => (
                  <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #0A1020', fontSize: 12 }}>
                    <span style={{ color: '#4A5568' }}>{item.label}</span>
                    <span style={{ color: item.alert ? '#FFD700' : '#94A3B8', fontWeight: 500 }}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* PATTERNS */}
            <div style={{ background: '#0D1421', border: '1px solid #1A2535', borderRadius: 12, padding: 20 }}>
              <div style={{ fontSize: 10, color: '#4A5568', letterSpacing: 2, marginBottom: 16 }}>PATTERNS DETECTED</div>
              {signal.patterns.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {signal.patterns.map(p => (
                    <span key={p} style={{ padding: '5px 10px', background: 'rgba(0,191,255,0.08)', border: '1px solid rgba(0,191,255,0.2)', borderRadius: 20, fontSize: 11, color: '#00BFFF' }}>
                      {p.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              ) : (
                <div style={{ color: '#4A5568', fontSize: 12 }}>No clear patterns — wait for setup</div>
              )}
            </div>

            {/* SIGNAL HISTORY */}
            {history.length > 1 && (
              <div style={{ background: '#0D1421', border: '1px solid #1A2535', borderRadius: 12, padding: 20, gridColumn: '1 / -1' }}>
                <div style={{ fontSize: 10, color: '#4A5568', letterSpacing: 2, marginBottom: 16 }}>SIGNAL HISTORY</div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                    <thead>
                      <tr style={{ color: '#4A5568', borderBottom: '1px solid #1A2535' }}>
                        {['TIME', 'SYMBOL', 'TF', 'SIGNAL', 'CONFIDENCE', 'ENTRY', 'STOP', 'T2', 'R:R', 'SESSION'].map(h => (
                          <th key={h} style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 500, fontSize: 10, letterSpacing: 1 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {history.slice(0, 10).map((s, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #0A1020' }}>
                          <td style={{ padding: '10px 12px', color: '#4A5568' }}>{new Date(s.timestamp).toLocaleTimeString()}</td>
                          <td style={{ padding: '10px 12px', color: '#E2E8F0', fontWeight: 600 }}>{s.symbol}</td>
                          <td style={{ padding: '10px 12px', color: '#4A5568' }}>{s.timeframe}</td>
                          <td style={{ padding: '10px 12px' }}>
                            <span style={{ color: s.signal === 'BUY' ? '#00FF94' : s.signal === 'SELL' ? '#FF3D5A' : '#FFD700', fontWeight: 700 }}>{s.signal}</span>
                          </td>
                          <td style={{ padding: '10px 12px', color: s.confidence > 75 ? '#00FF94' : '#94A3B8' }}>{s.confidence}%</td>
                          <td style={{ padding: '10px 12px', color: '#94A3B8' }}>${s.entry}</td>
                          <td style={{ padding: '10px 12px', color: '#FF3D5A' }}>${s.stopLoss}</td>
                          <td style={{ padding: '10px 12px', color: '#00FF94' }}>${s.target2}</td>
                          <td style={{ padding: '10px 12px', color: s.riskReward >= 2 ? '#00FF94' : '#FFD700' }}>{s.riskReward}:1</td>
                          <td style={{ padding: '10px 12px', color: '#4A5568', fontSize: 10 }}>{s.session}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {!signal && !loading && (
          <div style={{ textAlign: 'center', padding: '80px 0', color: '#4A5568' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>⚡</div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 20, fontWeight: 700, color: '#1A2535', marginBottom: 8 }}>SELECT A SYMBOL AND ANALYZE</div>
            <div style={{ fontSize: 12, maxWidth: 400, margin: '0 auto', lineHeight: 1.8 }}>
              AI-powered signals using 40+ technical factors. Trained on tradermonty's VCP, technical-analyst, edge-signal-aggregator and macro-regime-detector methodologies.
            </div>
          </div>
        )}

        {/* Disclaimer */}
        <div style={{ marginTop: 32, padding: '16px 20px', background: '#0D1421', borderRadius: 8, border: '1px solid #1A2535', fontSize: 11, color: '#2A3548', lineHeight: 1.8 }}>
          ⚠ DISCLAIMER: TradeSignal.AI provides algorithmic analysis for educational purposes only. Not financial advice. All trades carry risk. Past signal performance does not guarantee future results. Always use proper risk management. US Session (9:30AM–4PM ET) provides highest signal reliability.
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        * { box-sizing: border-box; }
      `}</style>
    </div>
  );
}
