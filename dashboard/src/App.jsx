import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import { io } from 'socket.io-client';
import Dashboard from './pages/Dashboard';
import Notifications from './pages/Notifications';
import Queues from './pages/Queues';

const socket = io(window.location.origin, {
    transports: ['websocket', 'polling'],
});

function App() {
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        socket.on('connect', () => setConnected(true));
        socket.on('disconnect', () => setConnected(false));

        return () => {
            socket.off('connect');
            socket.off('disconnect');
        };
    }, []);

    return (
        <BrowserRouter>
            <div className="app">
                <aside className="sidebar">
                    <div className="logo">
                        <div className="logo-icon">🔔</div>
                        <span className="logo-text">Notifier</span>
                    </div>

                    <nav className="nav">
                        <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="3" y="3" width="7" height="7" rx="1" />
                                <rect x="14" y="3" width="7" height="7" rx="1" />
                                <rect x="3" y="14" width="7" height="7" rx="1" />
                                <rect x="14" y="14" width="7" height="7" rx="1" />
                            </svg>
                            <span>Dashboard</span>
                        </NavLink>

                        <NavLink to="/notifications" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                            </svg>
                            <span>Notifications</span>
                        </NavLink>

                        <NavLink to="/queues" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <line x1="8" y1="6" x2="21" y2="6" />
                                <line x1="8" y1="12" x2="21" y2="12" />
                                <line x1="8" y1="18" x2="21" y2="18" />
                                <line x1="3" y1="6" x2="3.01" y2="6" />
                                <line x1="3" y1="12" x2="3.01" y2="12" />
                                <line x1="3" y1="18" x2="3.01" y2="18" />
                            </svg>
                            <span>Queues</span>
                        </NavLink>
                    </nav>

                    <div className="live-indicator">
                        <span className={`live-dot ${connected ? '' : 'disconnected'}`}
                            style={{ background: connected ? '#22c55e' : '#ef4444' }} />
                        <span>{connected ? 'Live' : 'Disconnected'}</span>
                    </div>
                </aside>

                <main className="main-content">
                    <Routes>
                        <Route path="/" element={<Dashboard socket={socket} />} />
                        <Route path="/notifications" element={<Notifications socket={socket} />} />
                        <Route path="/queues" element={<Queues socket={socket} />} />
                    </Routes>
                </main>
            </div>
        </BrowserRouter>
    );
}

export default App;
