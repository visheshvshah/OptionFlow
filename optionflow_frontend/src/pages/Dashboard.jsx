import { useMemo, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend } from 'chart.js';
import { useAuth } from '../context/AuthContext';
import { analyseOption, saveAnalysis } from '../api/client';
import StockSearch from '../components/StockSearch';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const Dashboard = () => {
  const { isAuthenticated } = useAuth();
  const [ticker, setTicker] = useState('');
  const [stockPrice, setStockPrice] = useState(null);
  const [fetchedPrice, setFetchedPrice] = useState(null);
  const [fetchedPriceNote, setFetchedPriceNote] = useState('');
  const [strikeK, setStrikeK] = useState(2500);
  const [sigma, setSigma] = useState(0.25);
  const [rateR, setRateR] = useState(0.07);
  const [expiryT, setExpiryT] = useState(0.25);
  const [analysis, setAnalysis] = useState(null);
  const [analysisError, setAnalysisError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [activeTab, setActiveTab] = useState('results');
  const [isAnalysing, setIsAnalysing] = useState(false);

  // Analyse button should only be enabled when a valid ticker+price are set
  const canAnalyse = Boolean(ticker && stockPrice && stockPrice > 0);

  const minStrike = Math.max(1, (stockPrice || 2500) * 0.5);
  const maxStrike = Math.max(minStrike + 1, (stockPrice || 2500) * 1.5);

  const handleAnalyse = async () => {
    if (!canAnalyse) return;
    setAnalysisError('');
    setSaveMessage('');
    setIsAnalysing(true);
    try {
      const response = await analyseOption({
        ticker,
        stock_price: Number(stockPrice),
        strike_K: Number(strikeK),
        sigma: Number(sigma),
        rate_r: Number(rateR),
        expiry_T: Number(expiryT),
      });
      setAnalysis(response.data);
      setActiveTab('results');
    } catch (err) {
      setAnalysisError(err.response?.data?.detail || 'Analysis failed. Please check your parameters and try again.');
    } finally {
      setIsAnalysing(false);
    }
  };

  const handleSave = async () => {
    setSaveMessage('');
    if (!analysis) return;
    try {
      await saveAnalysis(analysis);
      setSaveMessage('SYS.MSG: ANALYSIS_SAVED_SUCCESSFULLY');
    } catch (err) {
      setSaveMessage('SYS.ERR: UNABLE_TO_SAVE — Check connection and try again.');
    }
  };

  const chartData = useMemo(() => {
    if (!analysis) return null;
    const base = stockPrice || 2500;
    const start = base * 0.5;
    const end = base * 1.5;
    const points = 30;
    const labels = Array.from({ length: points }, (_, i) => Number((start + ((end - start) * i) / (points - 1)).toFixed(2)));
    const intrinsic = labels.map((s) => Math.max(s - strikeK, 0));
    const bsLine = labels.map(() => analysis.bs_price);
    return {
      labels,
      datasets: [
        {
          label: 'Black-Scholes',
          data: bsLine,
          borderColor: '#f5a623',
          backgroundColor: 'rgba(245, 166, 35, 0.1)',
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.1,
        },
        {
          label: 'Intrinsic payoff',
          data: intrinsic,
          borderColor: '#00ff41',
          backgroundColor: 'rgba(0, 255, 65, 0.1)',
          borderWidth: 2,
          pointRadius: 0,
          borderDash: [5, 5],
          tension: 0.1,
        },
      ],
    };
  }, [analysis, stockPrice, strikeK]);

  const comparisonRows = useMemo(() => {
    if (!analysis) return [];
    const base = analysis.bs_price;
    return [
      { method: 'Black-Scholes', price: analysis.bs_price, diff: 0 },
      { method: 'Finite Difference', price: analysis.fd_price, diff: analysis.fd_price - (base || 0) },
      { method: 'Monte Carlo', price: analysis.mc_price, diff: analysis.mc_price - (base || 0) },
    ];
  }, [analysis]);

  return (
    <main style={{ paddingTop: 80, paddingBottom: 60 }}>
      <div className="container" style={{ display: 'grid', gap: 20 }}>
        <div className="dashboard-grid" style={{ display: 'grid', gap: 20, gridTemplateColumns: 'minmax(300px, 1fr) 2fr', alignItems: 'start' }}>
          
          <div style={{ display: 'grid', gap: 20 }}>
            {/* Input Panel */}
            <div className="card panel-accent" style={{ padding: 20 }}>
              <h2 className="section-title" style={{ fontSize: '1.2rem', marginTop: 0 }}>&gt; SYS.STOCK_INPUT</h2>
              <StockSearch
                value={ticker}
                onChange={(newTicker) => {
                  setTicker(newTicker);
                  // If onChange is called with empty string, it means selection was cleared
                  if (!newTicker) {
                    setStockPrice(null);
                    setFetchedPrice(null);
                    setFetchedPriceNote('');
                    setAnalysis(null);
                  }
                }}
                onStockSelect={(selectedTicker, selectedName, livePrice, note) => {
                  setTicker(selectedTicker);
                  setStockPrice(livePrice);
                  setStrikeK(livePrice);
                  setFetchedPrice(livePrice);
                  setFetchedPriceNote(note || '');
                }}
              />
              {fetchedPrice && fetchedPriceNote === 'LIVE_PRICE' && (
                <p className="text-green" style={{ margin: '12px 0 0', fontSize: '0.9rem' }}>
                  [OK] LIVE_PRICE_FETCHED: ₹{fetchedPrice}
                </p>
              )}
              {fetchedPrice && fetchedPriceNote?.includes('LAST_CLOSE') && (
                <p style={{ margin: '12px 0 0', fontSize: '0.9rem', color: '#f0a500' }}>
                  [OK] LAST_CLOSE: ₹{fetchedPrice} (Market closed — using last trading price)
                </p>
              )}
              {fetchedPrice && fetchedPriceNote === 'MANUAL_PRICE_SET' && (
                <p className="text-amber" style={{ margin: '12px 0 0', fontSize: '0.9rem' }}>
                  [OK] MANUAL_PRICE: ₹{fetchedPrice}
                </p>
              )}
            </div>

            {/* Params Panel */}
            <div className="card panel-accent" style={{ padding: 20, display: 'grid', gap: 16 }}>
              <h2 className="section-title" style={{ fontSize: '1.2rem', marginTop: 0 }}>&gt; SYS.PARAMETERS</h2>
              <label style={{ display: 'grid', gap: 8 }}>
                <span style={{ color: 'var(--cyan)' }}>STRIKE_K: ₹{strikeK.toFixed(0)}</span>
                <input
                  type="range"
                  min={minStrike}
                  max={maxStrike}
                  value={strikeK}
                  onChange={(e) => setStrikeK(Number(e.target.value))}
                  aria-label="Strike price"
                  aria-valuetext={`₹${strikeK.toFixed(0)}`}
                />
              </label>
              <label style={{ display: 'grid', gap: 8 }}>
                <span style={{ color: 'var(--cyan)' }}>VOLATILITY_σ: {sigma.toFixed(2)}</span>
                <input
                  type="range"
                  min={0.05}
                  max={1.0}
                  step={0.01}
                  value={sigma}
                  onChange={(e) => setSigma(Number(e.target.value))}
                  aria-label="Implied volatility"
                  aria-valuetext={sigma.toFixed(2)}
                />
              </label>
              <label style={{ display: 'grid', gap: 8 }}>
                <span style={{ color: 'var(--cyan)' }}>RISK_FREE_RATE_r: {rateR.toFixed(2)}</span>
                <input
                  type="range"
                  min={0.01}
                  max={0.2}
                  step={0.01}
                  value={rateR}
                  onChange={(e) => setRateR(Number(e.target.value))}
                  aria-label="Risk-free interest rate"
                  aria-valuetext={rateR.toFixed(2)}
                />
              </label>
              <label style={{ display: 'grid', gap: 8 }}>
                <span style={{ color: 'var(--cyan)' }}>TIME_TO_EXPIRY_T: {expiryT.toFixed(2)} YRS</span>
                <input
                  type="range"
                  min={0.08}
                  max={2.0}
                  step={0.01}
                  value={expiryT}
                  onChange={(e) => setExpiryT(Number(e.target.value))}
                  aria-label="Time to expiry"
                  aria-valuetext={`${expiryT.toFixed(2)} years`}
                />
              </label>
              
              <div style={{ marginTop: '10px' }}>
                <button
                  id="analyse-button"
                  className="button"
                  style={{
                    width: '100%',
                    marginBottom: 10,
                    opacity: canAnalyse ? 1 : 0.5,
                    cursor: canAnalyse ? 'pointer' : 'not-allowed',
                  }}
                  onClick={handleAnalyse}
                  disabled={!canAnalyse || isAnalysing}
                >
                  {isAnalysing ? '[ COMPUTING... ]' : '[ EXECUTE: ANALYSE ]'}
                </button>
                {!canAnalyse && !analysis && (
                  <p style={{ margin: '0 0 10px', color: 'var(--muted)', fontSize: '0.8rem' }}>
                    ↑ Search and select a ticker above to begin analysis
                  </p>
                )}
                {analysis && (
                  <button className="button outline" style={{ width: '100%' }} onClick={handleSave}>[ SYS.SAVE_ANALYSIS ]</button>
                )}
              </div>

              {analysisError && <p className="text-red" style={{ margin: 0, fontSize: '0.9rem' }}>ERR: {analysisError}</p>}
              {saveMessage && <p className={saveMessage.includes('ERR') ? "text-red" : "text-green"} style={{ margin: 0, fontSize: '0.9rem' }}>{saveMessage}</p>}
            </div>
          </div>

          <div style={{ display: 'grid', gap: 20 }}>
            {/* Tabs */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {['results', 'greeks', 'comparison'].map((tab) => (
                <button key={tab} className={`button ${activeTab === tab ? '' : 'outline'}`} style={{ flex: 1, minWidth: '120px' }} onClick={() => setActiveTab(tab)}>
                  [ {tab.toUpperCase()} ]
                </button>
              ))}
            </div>

            {/* Results Tab */}
            {activeTab === 'results' && (
              <div className="card panel-accent" style={{ padding: 20 }}>
                <h2 className="section-title" style={{ fontSize: '1.2rem', marginTop: 0 }}>&gt; SYS.PRICING_RESULTS</h2>
                <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                  {analysis ? [
                    { title: 'BLACK_SCHOLES', value: analysis.bs_price, subtitle: 'ANALYTICAL_SOL' },
                    { title: 'FINITE_DIFFERENCE', value: analysis.fd_price, subtitle: 'CRANK_NICOLSON_PDE' },
                    {
                      title: 'MONTE_CARLO',
                      value: analysis.mc_price,
                      subtitle: analysis.mc_confidence_interval
                        ? `95% CI: ₹${analysis.mc_confidence_interval.lower} – ₹${analysis.mc_confidence_interval.upper}`
                        : '10000_PATHS_SIM',
                    },
                  ].map((card) => (
                    <div key={card.title} style={{ padding: 16, background: '#000', border: '1px solid var(--border)', borderLeft: '2px solid var(--blue)' }}>
                      <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.85rem' }}>{card.title}</p>
                      <p className="text-bright" style={{ margin: '10px 0 0', fontSize: '1.8rem', fontWeight: 700 }}>₹{card.value.toFixed(2)}</p>
                      <p style={{ margin: '6px 0 0', color: 'var(--cyan)', fontSize: '0.75rem' }}>{card.subtitle}</p>
                    </div>
                  )) : (
                    <div style={{ gridColumn: '1 / -1', padding: 24, textAlign: 'center' }}>
                      <p style={{ color: 'var(--muted)', margin: 0 }}>AWAITING_EXECUTION...</p>
                      {!canAnalyse && (
                        <p style={{ color: 'var(--cyan)', margin: '12px 0 0', fontSize: '0.85rem' }}>
                          → Search a ticker above, set parameters, then click [ EXECUTE: ANALYSE ]
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {analysis && chartData && (
                  <div style={{ marginTop: 24 }}>
                    <h3 style={{ margin: '0 0 12px', fontSize: '1rem', color: 'var(--muted)', textTransform: 'uppercase' }}>// OPTION_VALUE_CHART</h3>
                    <div style={{ padding: 16, background: '#000', border: '1px solid var(--border)', height: '320px', width: '100%' }}>
                      <Line data={chartData} options={{
                        scales: {
                          x: {
                            display: true,
                            title: {
                              display: true,
                              text: 'Stock Price (₹)',
                              color: '#f0a500',
                              font: { family: 'monospace', size: 11 }
                            },
                            ticks: {
                              color: '#888888',
                              font: { family: 'monospace', size: 10 },
                              maxTicksLimit: 8
                            },
                            grid: {
                              color: 'rgba(255,255,255,0.05)'
                            }
                          },
                          y: {
                            display: true,
                            title: {
                              display: true,
                              text: 'Option Value (₹)',
                              color: '#f0a500', 
                              font: { family: 'monospace', size: 11 }
                            },
                            ticks: {
                              color: '#888888',
                              font: { family: 'monospace', size: 10 },
                              callback: (val) => '₹' + val.toFixed(0)
                            },
                            grid: {
                              color: 'rgba(255,255,255,0.05)'
                            },
                            beginAtZero: true
                          }
                        },
                        plugins: {
                          legend: {
                            display: true,
                            position: 'top',
                            labels: {
                              color: '#cccccc',
                              font: { family: 'monospace', size: 10 },
                              usePointStyle: true
                            }
                          },
                          tooltip: {
                            callbacks: {
                              label: (ctx) => ctx.dataset.label + ': ₹' + 
                                        ctx.parsed.y.toFixed(2)
                            }
                          }
                        },
                        layout: {
                          padding: { top: 10, bottom: 20, left: 10, right: 20 }
                        },
                        maintainAspectRatio: false,
                        responsive: true
                      }} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Greeks Tab */}
            {activeTab === 'greeks' && (
              <div className="card panel-accent" style={{ padding: 20 }}>
                <h2 className="section-title" style={{ fontSize: '1.2rem', marginTop: 0 }}>&gt; SYS.RISK_GREEKS</h2>
                {analysis ? (
                  <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                    {Object.entries(analysis.greeks).map(([key, value]) => {
                      const label = key.toUpperCase();
                      const positive = value >= 0;
                      const explanations = {
                        delta: `Δ GAIN ₹${value.toFixed(4)} / ₹1 STOCK_RISE`,
                        gamma: `Γ DELTA_CHANGE ${value.toFixed(6)} / ₹1 STOCK`,
                        theta: `Θ LOSS ₹${Math.abs(value).toFixed(4)} / DAY`,
                        vega: `ν GAIN ₹${value.toFixed(4)} / 1% VOL_RISE`,
                        rho: `ρ GAIN ₹${value.toFixed(4)} / 1% RATE_RISE`,
                      };
                      return (
                        <div key={key} style={{ padding: 16, background: '#000', border: '1px solid var(--border)', borderLeft: `2px solid ${positive ? 'var(--green)' : 'var(--red)'}` }}>
                          <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.85rem' }}>{label}</p>
                          <p style={{ margin: '8px 0 0', fontSize: '1.5rem', color: positive ? 'var(--green)' : 'var(--red)' }}>{Number(value).toFixed(key === 'gamma' ? 6 : 4)}</p>
                          <p style={{ marginTop: 8, color: 'var(--muted)', fontSize: '0.75rem' }}>{explanations[key]}</p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ color: 'var(--muted)' }}>AWAITING_EXECUTION...</p>
                )}
              </div>
            )}

            {/* Comparison Tab */}
            {activeTab === 'comparison' && (
              <div className="card panel-accent" style={{ padding: 20 }}>
                <h2 className="section-title" style={{ fontSize: '1.2rem', marginTop: 0 }}>&gt; SYS.MODEL_COMPARISON</h2>
                {analysis ? (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr>
                          <th style={{ padding: '12px 8px', borderBottom: '1px solid var(--border-light)' }}>MODEL</th>
                          <th style={{ padding: '12px 8px', borderBottom: '1px solid var(--border-light)', textAlign: 'right' }}>PRICE</th>
                          <th style={{ padding: '12px 8px', borderBottom: '1px solid var(--border-light)', textAlign: 'right' }}>VS_BLACK_SCHOLES</th>
                          <th style={{ padding: '12px 8px', borderBottom: '1px solid var(--border-light)', textAlign: 'right' }}>ERR_%</th>
                        </tr>
                      </thead>
                      <tbody>
                        {comparisonRows.map((row) => {
                          // Guard against zero-division when bs_price is 0
                          const error = row.method === 'Black-Scholes'
                            ? 0
                            : (analysis.bs_price > 0
                                ? Math.abs((row.diff / analysis.bs_price) * 100)
                                : null);
                          const errorDisplay = error === null ? 'N/A' : `${error.toFixed(4)}%`;
                          const statusColor = error === null
                            ? 'var(--muted)'
                            : error < 1
                              ? 'var(--green)'
                              : error < 3
                                ? 'var(--amber)'
                                : 'var(--red)';
                          return (
                            <tr key={row.method}>
                              <td style={{ padding: '12px 8px', borderBottom: '1px solid #1a1a1a', color: 'var(--cyan)' }}>{row.method.toUpperCase()}</td>
                              <td style={{ padding: '12px 8px', borderBottom: '1px solid #1a1a1a', textAlign: 'right' }}>₹{row.price.toFixed(4)}</td>
                              <td style={{ padding: '12px 8px', borderBottom: '1px solid #1a1a1a', textAlign: 'right', color: row.diff >= 0 ? 'var(--green)' : 'var(--red)' }}>
                                {row.diff >= 0 ? '+' : '-'}₹{Math.abs(row.diff).toFixed(4)}
                              </td>
                              <td style={{ padding: '12px 8px', borderBottom: '1px solid #1a1a1a', textAlign: 'right', color: statusColor }}>{errorDisplay}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {analysis.mc_confidence_interval && (
                      <p style={{ marginTop: 12, color: 'var(--muted)', fontSize: '0.8rem' }}>
                        MC 95% CI: ₹{analysis.mc_confidence_interval.lower} – ₹{analysis.mc_confidence_interval.upper}
                      </p>
                    )}
                  </div>
                ) : (
                  <p style={{ color: 'var(--muted)' }}>AWAITING_EXECUTION...</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};

export default Dashboard;