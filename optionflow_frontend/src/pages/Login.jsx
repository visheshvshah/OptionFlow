import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { login as loginApi } from '../api/client';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const successMessage = location.state?.message || '';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const response = await loginApi(email, password);
      login(response.data.access_token, email);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'ERR: INVALID_CREDENTIALS');
    }
  };

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '60px 20px' }}>
      <div className="card panel-accent" style={{ width: 'min(500px, 100%)', padding: 36, borderTopColor: 'var(--blue)' }}>
        <h1 className="section-title" style={{ marginTop: 0, fontSize: '1.5rem', borderBottom: 'none' }}>&gt; SYS.AUTH_LOGIN <span className="cursor-blink"></span></h1>
        {successMessage && <div className="text-green" style={{ marginBottom: 18 }}>[OK] {successMessage}</div>}
        {error && <div className="text-red" style={{ marginBottom: 18 }}>[!] {error}</div>}
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 20 }}>
          <label>
            <span style={{ display: 'block', marginBottom: 8, color: 'var(--cyan)', textTransform: 'uppercase' }}>USR_EMAIL</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="USER@DOMAIN.COM" required style={{ width: '100%' }} />
          </label>
          <label>
            <span style={{ display: 'block', marginBottom: 8, color: 'var(--cyan)', textTransform: 'uppercase' }}>USR_PASSWORD</span>
            <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="********" required style={{ width: '100%' }} />
          </label>
          <button className="button" type="submit" style={{ marginTop: 10 }}>[ EXECUTE: LOGIN ]</button>
        </form>
        <p style={{ marginTop: 24, color: 'var(--muted)', textAlign: 'center' }}>
          NEW_USER? <Link to="/signup" style={{ color: 'var(--blue)', textDecoration: 'underline' }}>INIT_SIGNUP</Link>
        </p>
      </div>
    </main>
  );
};

export default Login;