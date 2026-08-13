import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Landing = () => {
  const { isAuthenticated } = useAuth();
  return (
    <main style={{ paddingTop: 80 }}>
      <section className="container" style={{ padding: '60px 0 40px' }}>
        <div style={{ display: 'grid', gap: '36px' }}>
          <div style={{ maxWidth: 720 }}>
            <p style={{ margin: 0, color: 'var(--green)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.2em' }}>
              &gt; INIT SYS.OPTIONFLOW //
            </p>
            <h1 className="section-title">Option Pricing. Powered by Mathematics.</h1>
            <p className="section-subtitle" style={{ color: 'var(--text)', fontFamily: '"JetBrains Mono", monospace' }}>
              Fetch live stock prices and analyse options using Black-Scholes, Finite Difference, and Monte Carlo methods — the same models used by quantitative analysts on Wall Street.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: 30 }}>
              <Link to={isAuthenticated ? '/dashboard' : '/signup'} className="button" style={{ minWidth: 180 }}>
                [ EXECUTE: GET_STARTED ]
              </Link>
              <button className="button outline" style={{ minWidth: 180 }} onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}>
                [ READ: DOCS ]
              </button>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 24, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', marginTop: '20px' }}>
            <div className="card panel-accent" style={{ padding: 24, borderTopColor: 'var(--blue)' }}>
              <h3 style={{ marginTop: 0, color: 'var(--blue)', textTransform: 'uppercase', fontSize: '1.1rem' }}>SYS.PRICING_MODELS</h3>
              <p className="text-muted" style={{ fontSize: '0.9rem', lineHeight: '1.5' }}>Compare Black-Scholes analytical solution, Crank-Nicolson finite difference PDE solver, and Monte Carlo simulation side by side.</p>
            </div>
            <div className="card panel-accent" style={{ padding: 24, borderTopColor: 'var(--cyan)' }}>
              <h3 style={{ marginTop: 0, color: 'var(--cyan)', textTransform: 'uppercase', fontSize: '1.1rem' }}>SYS.LIVE_DATA</h3>
              <p className="text-muted" style={{ fontSize: '0.9rem', lineHeight: '1.5' }}>Fetch real-time stock prices for any NSE or global ticker via Yahoo Finance. No manual price entry needed.</p>
            </div>
            <div className="card panel-accent" style={{ padding: 24, borderTopColor: 'var(--green)' }}>
              <h3 style={{ marginTop: 0, color: 'var(--green)', textTransform: 'uppercase', fontSize: '1.1rem' }}>SYS.RISK_GREEKS</h3>
              <p className="text-muted" style={{ fontSize: '0.9rem', lineHeight: '1.5' }}>Visualise Delta, Gamma, Theta, Vega, and Rho — the five sensitivity measures used by every options trader.</p>
            </div>
          </div>
        </div>
      </section>
      <section id="features" className="container" style={{ padding: '40px 0 80px' }}>
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
          <h2 className="section-title">Workflow_Execution</h2>
          <div style={{ display: 'grid', gap: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
            <div className="card" style={{ padding: 24, borderLeft: '2px solid var(--blue)' }}>
              <p style={{ margin: '0 0 10px', fontWeight: 700, color: 'var(--blue)' }}>[ STEP 01 ]</p>
              <h3 style={{ margin: '0 0 10px', textTransform: 'uppercase', fontSize: '1.1rem' }}>Enter Ticker</h3>
              <p className="text-muted" style={{ fontSize: '0.85rem' }}>Type your NSE or global symbol and automatically normalise it for live pricing.</p>
            </div>
            <div className="card" style={{ padding: 24, borderLeft: '2px solid var(--cyan)' }}>
              <p style={{ margin: '0 0 10px', fontWeight: 700, color: 'var(--cyan)' }}>[ STEP 02 ]</p>
              <h3 style={{ margin: '0 0 10px', textTransform: 'uppercase', fontSize: '1.1rem' }}>Set Parameters</h3>
              <p className="text-muted" style={{ fontSize: '0.85rem' }}>Choose strike price, volatility, rate, and expiry to model your option scenario.</p>
            </div>
            <div className="card" style={{ padding: 24, borderLeft: '2px solid var(--green)' }}>
              <p style={{ margin: '0 0 10px', fontWeight: 700, color: 'var(--green)' }}>[ STEP 03 ]</p>
              <h3 style={{ margin: '0 0 10px', textTransform: 'uppercase', fontSize: '1.1rem' }}>Analyse Risk</h3>
              <p className="text-muted" style={{ fontSize: '0.85rem' }}>Run the models and visualise option value plus Greeks in a single dashboard.</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default Landing;