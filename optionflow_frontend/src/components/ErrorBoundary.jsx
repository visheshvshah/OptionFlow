import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // In production, this would go to an error reporting service
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught:', error, errorInfo);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '60px 20px' }}>
          <div className="card panel-accent" style={{ width: 'min(600px, 100%)', padding: 36, borderTopColor: 'var(--red)' }}>
            <h1 className="section-title" style={{ marginTop: 0, fontSize: '1.3rem', color: 'var(--red)', borderBottom: 'none' }}>
              &gt; SYS.RUNTIME_ERROR
            </h1>
            <p style={{ color: 'var(--text)', margin: '16px 0', lineHeight: 1.6 }}>
              An unexpected error occurred. This has been logged and the team will investigate.
            </p>
            {import.meta.env.DEV && this.state.error && (
              <pre style={{
                background: '#000',
                border: '1px solid var(--border)',
                padding: 16,
                fontSize: '0.8rem',
                color: 'var(--red)',
                overflow: 'auto',
                maxHeight: 200,
                margin: '16px 0',
              }}>
                {this.state.error.toString()}
              </pre>
            )}
            <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
              <button className="button" onClick={this.handleReset}>
                [ RETRY ]
              </button>
              <button
                className="button outline"
                onClick={() => { window.location.href = '/'; }}
              >
                [ RETURN_HOME ]
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
