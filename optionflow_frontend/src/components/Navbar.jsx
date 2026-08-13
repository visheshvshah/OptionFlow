import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState, useEffect } from 'react';

const Navbar = () => {
  const { isAuthenticated, email, logout } = useAuth();
  const navigate = useNavigate();
  const [time, setTime] = useState(new Date().toLocaleTimeString('en-US', { hour12: false }));

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString('en-US', { hour12: false }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="card" style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 50, zIndex: 50, background: '#000', borderBottom: '1px solid var(--blue)', borderRadius: 0, boxShadow: 'none' }}>
      <div className="container" style={{ display: 'flex', alignItems: 'center', height: '100%', justifyContent: 'space-between', fontFamily: '"JetBrains Mono", monospace' }}>
        <Link to="/" style={{ fontWeight: 700, color: 'var(--blue)', fontSize: '1.1rem', letterSpacing: '0.05em' }}>
          &gt; OPTIONFLOW_SYS <span className="cursor-blink"></span>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          {isAuthenticated ? (
            <>
              <span style={{ color: 'var(--cyan)', fontSize: '0.9rem' }}>SYS_TIME: {time}</span>
              <span style={{ color: 'var(--green)', fontSize: '0.9rem', textTransform: 'uppercase' }}>USR: {email.split('@')[0]}</span>
              <Link className="button outline" to="/dashboard" style={{ height: 30, padding: '0 12px', fontSize: '0.8rem' }}>
                [ DASHBOARD ]
              </Link>
              <Link className="button outline" to="/history" style={{ height: 30, padding: '0 12px', fontSize: '0.8rem' }}>
                [ HISTORY ]
              </Link>
              <button className="button outline" style={{ height: 30, padding: '0 12px', fontSize: '0.8rem' }} onClick={() => { logout(); navigate('/'); }}>
                [ LOGOUT ]
              </button>
            </>
          ) : (
            <> 
              <Link className="button outline" to="/login" style={{ height: 30, padding: '0 12px', fontSize: '0.8rem' }}>
                [ LOGIN ]
              </Link>
              <Link className="button" to="/signup" style={{ height: 30, padding: '0 12px', fontSize: '0.8rem', background: 'var(--blue)', color: '#000' }}>
                [ SIGN_UP ]
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;