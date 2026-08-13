import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getHistory, deleteAnalysis } from '../api/client';

const PAGE_SIZE = 20;

const History = () => {
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadHistory = async (offset = 0, append = false) => {
    if (offset === 0) setLoading(true);
    else setLoadingMore(true);
    setError('');
    try {
      const response = await getHistory({ params: { limit: PAGE_SIZE, offset } });
      const data = response.data;

      // Support both paginated response (new) and flat array (backward compat)
      if (Array.isArray(data)) {
        // Legacy flat array response
        setHistory(append ? (prev) => [...prev, ...data] : data);
        setHasMore(false);
        setTotal(data.length);
      } else {
        // New paginated response
        setHistory(append ? (prev) => [...prev, ...data.items] : data.items);
        setHasMore(data.has_more);
        setTotal(data.total);
      }
    } catch (err) {
      setError('ERR: UNABLE_TO_LOAD_HISTORY — Check your connection and try again.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleLoadMore = () => {
    loadHistory(history.length, true);
  };

  const handleDelete = async (id) => {
    try {
      await deleteAnalysis(id);
      setHistory((current) => current.filter((item) => item.id !== id));
      setTotal((prev) => prev - 1);
    } catch (err) {
      setError('ERR: UNABLE_TO_DELETE_RECORD — Please try again.');
    }
  };

  return (
    <main style={{ paddingTop: 80, paddingBottom: 60 }}>
      <div className="container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <button
            className="button outline"
            style={{ color: '#f0a500', borderColor: '#f0a500', fontFamily: 'monospace', height: 34, padding: '0 12px', fontSize: '0.8rem', background: 'transparent' }}
            onClick={() => navigate('/dashboard')}
          >
            [ ← BACK_TO_ANALYSIS ]
          </button>
          <h1 className="section-title" style={{ margin: 0 }}>
            &gt; SYS.ANALYSIS_HISTORY <span className="cursor-blink"></span>
            {total > 0 && <span style={{ color: 'var(--muted)', fontSize: '0.8rem', marginLeft: 12 }}>({total} records)</span>}
          </h1>
        </div>
        
        {loading ? (
          <div className="card panel-accent" style={{ padding: 28, borderTopColor: 'var(--cyan)' }}>
            <p className="cursor-blink" style={{ color: 'var(--cyan)', margin: 0 }}>FETCHING_RECORDS</p>
          </div>
        ) : error ? (
          <div className="card panel-accent" style={{ padding: 28, borderTopColor: 'var(--red)' }}>
            <p style={{ color: 'var(--red)', margin: '0 0 12px' }}>[!] {error}</p>
            <button className="button outline" style={{ fontSize: '0.8rem', padding: '6px 12px' }} onClick={() => loadHistory()}>
              [ RETRY ]
            </button>
          </div>
        ) : history.length === 0 ? (
          <div className="card panel-accent" style={{ padding: 28, borderTopColor: 'var(--muted)' }}>
            <p style={{ color: 'var(--muted)', margin: 0 }}>NO_ANALYSES_FOUND — Run an analysis and save it to see history</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 20 }}>
            {history.map((item) => (
              <div key={item.id} className="card" style={{ padding: 24, borderLeft: '2px solid var(--blue)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h2 style={{ margin: 0, color: 'var(--blue)', fontSize: '1.2rem', textTransform: 'uppercase' }}>TICKER: {item.ticker}</h2>
                    <p style={{ margin: '8px 0 0', color: 'var(--muted)', fontSize: '0.85rem' }}>TIMESTAMP: {new Date(item.created_at).toLocaleString()}</p>
                  </div>
                  <button className="button outline" style={{ height: 36, padding: '0 12px', fontSize: '0.8rem', color: 'var(--red)', borderColor: 'var(--red)' }} onClick={() => handleDelete(item.id)}>
                    [ DELETE_RECORD ]
                  </button>
                </div>
                <div style={{ display: 'grid', gap: 8, marginTop: 18, borderTop: '1px solid var(--border-light)', paddingTop: 12 }}>
                  <p style={{ margin: 0, color: 'var(--cyan)' }}>STOCK_PRICE: ₹{item.stock_price} | STRIKE: ₹{item.strike_K} | σ: {item.sigma} | T: {item.expiry_T}yr</p>
                  <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginTop: 4 }}>
                    <span style={{ color: 'var(--text)' }}>BS: ₹{item.bs_price?.toFixed(4) ?? 'N/A'}</span>
                    <span style={{ color: 'var(--text)' }}>FD: ₹{item.fd_price?.toFixed(4) ?? 'N/A'}</span>
                    <span style={{ color: 'var(--text)' }}>MC: ₹{item.mc_price?.toFixed(4) ?? 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginTop: 4, color: 'var(--muted)', fontSize: '0.85rem' }}>
                    <span>Δ: {item.greeks?.delta?.toFixed(4) ?? 'N/A'}</span>
                    <span>Γ: {item.greeks?.gamma?.toFixed(6) ?? 'N/A'}</span>
                    <span>Θ: {item.greeks?.theta?.toFixed(4) ?? 'N/A'}</span>
                    <span>ν: {item.greeks?.vega?.toFixed(4) ?? 'N/A'}</span>
                    <span>ρ: {item.greeks?.rho?.toFixed(4) ?? 'N/A'}</span>
                  </div>
                </div>
              </div>
            ))}

            {hasMore && (
              <button
                className="button outline"
                style={{ width: '100%', padding: '12px 0' }}
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? '[ LOADING... ]' : `[ LOAD_MORE — ${history.length} of ${total} ]`}
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
};

export default History;