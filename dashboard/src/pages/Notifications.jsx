import { useState, useEffect } from 'react';
import { format } from 'date-fns';

export default function Notifications({ socket }) {
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        status: '',
        channel: '',
    });
    const [selectedNotification, setSelectedNotification] = useState(null);

    useEffect(() => {
        fetchNotifications();

        socket.on('notification:created', (notification) => {
            setNotifications(prev => [notification, ...prev].slice(0, 100));
        });

        socket.on('notification:updated', (updated) => {
            setNotifications(prev =>
                prev.map(n => n.id === updated.id ? updated : n)
            );
        });

        return () => {
            socket.off('notification:created');
            socket.off('notification:updated');
        };
    }, [socket]);

    useEffect(() => {
        fetchNotifications();
    }, [filters]);

    const fetchNotifications = async () => {
        try {
            const params = new URLSearchParams();
            if (filters.status) params.append('status', filters.status);
            if (filters.channel) params.append('channel', filters.channel);
            params.append('limit', '100');

            const res = await fetch(`/api/notifications?${params}`);
            const data = await res.json();
            setNotifications(data.data);
        } catch (error) {
            console.error('Failed to fetch notifications:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleRetry = async (id) => {
        try {
            await fetch(`/api/notifications/${id}/retry`, { method: 'POST' });
            fetchNotifications();
        } catch (error) {
            console.error('Failed to retry notification:', error);
        }
    };

    const viewDetails = async (id) => {
        try {
            const res = await fetch(`/api/notifications/${id}`);
            const data = await res.json();
            setSelectedNotification(data);
        } catch (error) {
            console.error('Failed to fetch notification details:', error);
        }
    };

    if (loading) {
        return (
            <div className="empty-state">
                <div className="empty-state-icon">⏳</div>
                <div className="empty-state-title">Loading...</div>
            </div>
        );
    }

    return (
        <div className="fade-in">
            <header className="page-header">
                <h1 className="page-title">Notifications</h1>
                <p className="page-subtitle">View and manage all notification deliveries</p>
            </header>

            {/* Filters */}
            <div className="filters">
                <select
                    className="filter-select"
                    value={filters.status}
                    onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                >
                    <option value="">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="processing">Processing</option>
                    <option value="delivered">Delivered</option>
                    <option value="failed">Failed</option>
                </select>

                <select
                    className="filter-select"
                    value={filters.channel}
                    onChange={(e) => setFilters({ ...filters, channel: e.target.value })}
                >
                    <option value="">All Channels</option>
                    <option value="email">Email</option>
                    <option value="sms">SMS</option>
                    <option value="push">Push</option>
                </select>

                <button className="btn btn-secondary" onClick={fetchNotifications}>
                    Refresh
                </button>
            </div>

            {/* Notifications Table */}
            <div className="card">
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Channel</th>
                                <th>Recipient</th>
                                <th>Status</th>
                                <th>Attempts</th>
                                <th>Created</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {notifications.length === 0 ? (
                                <tr>
                                    <td colSpan="7">
                                        <div className="empty-state">
                                            <div className="empty-state-icon">📭</div>
                                            <div className="empty-state-title">No notifications found</div>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                notifications.map((notification) => (
                                    <tr key={notification.id}>
                                        <td>
                                            <code style={{ fontSize: '12px', color: '#a1a1aa' }}>
                                                {notification.id.substring(0, 12)}...
                                            </code>
                                        </td>
                                        <td>
                                            <span className={`badge ${notification.channel}`}>
                                                {notification.channel}
                                            </span>
                                        </td>
                                        <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {notification.recipient}
                                        </td>
                                        <td>
                                            <span className={`badge ${notification.status}`}>
                                                {notification.status}
                                            </span>
                                        </td>
                                        <td>{notification.attempts}/{notification.max_attempts}</td>
                                        <td style={{ color: '#a1a1aa', fontSize: '13px' }}>
                                            {format(new Date(notification.created_at), 'MMM d, HH:mm:ss')}
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <button
                                                    className="btn btn-secondary btn-sm"
                                                    onClick={() => viewDetails(notification.id)}
                                                >
                                                    View
                                                </button>
                                                {notification.status === 'failed' && (
                                                    <button
                                                        className="btn btn-primary btn-sm"
                                                        onClick={() => handleRetry(notification.id)}
                                                    >
                                                        Retry
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Detail Modal */}
            {selectedNotification && (
                <div
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(0,0,0,0.7)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                    }}
                    onClick={() => setSelectedNotification(null)}
                >
                    <div
                        className="card"
                        style={{ width: '600px', maxHeight: '80vh', overflow: 'auto' }}
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="card-header">
                            <h3 className="card-title">Notification Details</h3>
                            <button
                                className="btn btn-secondary btn-sm"
                                onClick={() => setSelectedNotification(null)}
                            >
                                ✕
                            </button>
                        </div>
                        <div className="card-body">
                            <div style={{ display: 'grid', gap: '16px' }}>
                                <div>
                                    <label style={{ color: '#71717a', fontSize: '12px', textTransform: 'uppercase' }}>
                                        ID
                                    </label>
                                    <div><code>{selectedNotification.id}</code></div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                                    <div>
                                        <label style={{ color: '#71717a', fontSize: '12px', textTransform: 'uppercase' }}>
                                            Channel
                                        </label>
                                        <div><span className={`badge ${selectedNotification.channel}`}>{selectedNotification.channel}</span></div>
                                    </div>
                                    <div>
                                        <label style={{ color: '#71717a', fontSize: '12px', textTransform: 'uppercase' }}>
                                            Status
                                        </label>
                                        <div><span className={`badge ${selectedNotification.status}`}>{selectedNotification.status}</span></div>
                                    </div>
                                </div>

                                <div>
                                    <label style={{ color: '#71717a', fontSize: '12px', textTransform: 'uppercase' }}>
                                        Recipient
                                    </label>
                                    <div>{selectedNotification.recipient}</div>
                                </div>

                                {selectedNotification.subject && (
                                    <div>
                                        <label style={{ color: '#71717a', fontSize: '12px', textTransform: 'uppercase' }}>
                                            Subject
                                        </label>
                                        <div>{selectedNotification.subject}</div>
                                    </div>
                                )}

                                <div>
                                    <label style={{ color: '#71717a', fontSize: '12px', textTransform: 'uppercase' }}>
                                        Body
                                    </label>
                                    <div style={{
                                        background: '#18181c',
                                        padding: '12px',
                                        borderRadius: '8px',
                                        fontSize: '13px',
                                        maxHeight: '150px',
                                        overflow: 'auto'
                                    }}>
                                        {selectedNotification.body}
                                    </div>
                                </div>

                                {selectedNotification.last_error && (
                                    <div>
                                        <label style={{ color: '#ef4444', fontSize: '12px', textTransform: 'uppercase' }}>
                                            Last Error
                                        </label>
                                        <div style={{ color: '#ef4444' }}>{selectedNotification.last_error}</div>
                                    </div>
                                )}

                                {/* Event Log */}
                                {selectedNotification.logs && selectedNotification.logs.length > 0 && (
                                    <div>
                                        <label style={{ color: '#71717a', fontSize: '12px', textTransform: 'uppercase' }}>
                                            Event Log
                                        </label>
                                        <div style={{
                                            background: '#18181c',
                                            borderRadius: '8px',
                                            marginTop: '8px'
                                        }}>
                                            {selectedNotification.logs.map((log, idx) => (
                                                <div
                                                    key={idx}
                                                    style={{
                                                        padding: '10px 12px',
                                                        borderBottom: idx < selectedNotification.logs.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        fontSize: '13px'
                                                    }}
                                                >
                                                    <span>{log.event}</span>
                                                    <span style={{ color: '#71717a', fontSize: '12px' }}>
                                                        {format(new Date(log.created_at), 'HH:mm:ss')}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
