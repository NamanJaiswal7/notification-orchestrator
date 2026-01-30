import { useState, useEffect } from 'react';

export default function Queues({ socket }) {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchQueueStats();

        // Refresh every 5 seconds
        const interval = setInterval(fetchQueueStats, 5000);

        return () => clearInterval(interval);
    }, []);

    const fetchQueueStats = async () => {
        try {
            const res = await fetch('/api/stats');
            const data = await res.json();
            setStats(data);
        } catch (error) {
            console.error('Failed to fetch queue stats:', error);
        } finally {
            setLoading(false);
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

    const channels = [
        {
            id: 'email',
            name: 'Email Queue',
            icon: '📧',
            color: '#6366f1',
            description: 'SendGrid / SMTP'
        },
        {
            id: 'sms',
            name: 'SMS Queue',
            icon: '📱',
            color: '#8b5cf6',
            description: 'Twilio'
        },
        {
            id: 'push',
            name: 'Push Queue',
            icon: '🔔',
            color: '#ec4899',
            description: 'Firebase Cloud Messaging'
        },
    ];

    return (
        <div className="fade-in">
            <header className="page-header">
                <h1 className="page-title">Queue Status</h1>
                <p className="page-subtitle">Monitor BullMQ queue health and processing status</p>
            </header>

            {/* Queue Cards */}
            <div style={{ display: 'grid', gap: '24px' }}>
                {channels.map((channel) => {
                    const queueStats = stats?.queues?.[channel.id] || { waiting: 0, active: 0, delayed: 0, failed: 0 };
                    const channelPerf = stats?.byChannel?.[channel.id] || { total: 0, delivered: 0 };
                    const deliveryRate = channelPerf.total > 0
                        ? ((channelPerf.delivered / channelPerf.total) * 100).toFixed(1)
                        : 100;

                    const total = queueStats.waiting + queueStats.active + queueStats.delayed;
                    const isHealthy = queueStats.failed === 0 && total < 100;

                    return (
                        <div key={channel.id} className="card">
                            <div className="card-header">
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <div style={{
                                        width: '44px',
                                        height: '44px',
                                        borderRadius: '12px',
                                        background: `${channel.color}20`,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '22px'
                                    }}>
                                        {channel.icon}
                                    </div>
                                    <div>
                                        <h3 className="card-title">{channel.name}</h3>
                                        <div style={{ fontSize: '13px', color: '#71717a' }}>{channel.description}</div>
                                    </div>
                                </div>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '6px 12px',
                                    borderRadius: '20px',
                                    background: isHealthy ? 'rgba(34, 197, 94, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                    color: isHealthy ? '#22c55e' : '#f59e0b',
                                    fontSize: '13px',
                                    fontWeight: '500'
                                }}>
                                    <span style={{
                                        width: '8px',
                                        height: '8px',
                                        borderRadius: '50%',
                                        background: 'currentColor'
                                    }} />
                                    {isHealthy ? 'Healthy' : 'Attention Needed'}
                                </div>
                            </div>

                            <div className="card-body">
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '24px' }}>
                                    <div>
                                        <div style={{ fontSize: '12px', color: '#71717a', marginBottom: '4px', textTransform: 'uppercase' }}>
                                            Waiting
                                        </div>
                                        <div style={{ fontSize: '28px', fontWeight: '700', color: '#f59e0b' }}>
                                            {queueStats.waiting}
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#71717a' }}>jobs in queue</div>
                                    </div>

                                    <div>
                                        <div style={{ fontSize: '12px', color: '#71717a', marginBottom: '4px', textTransform: 'uppercase' }}>
                                            Active
                                        </div>
                                        <div style={{ fontSize: '28px', fontWeight: '700', color: '#3b82f6' }}>
                                            {queueStats.active}
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#71717a' }}>processing now</div>
                                    </div>

                                    <div>
                                        <div style={{ fontSize: '12px', color: '#71717a', marginBottom: '4px', textTransform: 'uppercase' }}>
                                            Delayed
                                        </div>
                                        <div style={{ fontSize: '28px', fontWeight: '700', color: '#a78bfa' }}>
                                            {queueStats.delayed}
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#71717a' }}>scheduled/retry</div>
                                    </div>

                                    <div>
                                        <div style={{ fontSize: '12px', color: '#71717a', marginBottom: '4px', textTransform: 'uppercase' }}>
                                            Failed
                                        </div>
                                        <div style={{ fontSize: '28px', fontWeight: '700', color: '#ef4444' }}>
                                            {queueStats.failed}
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#71717a' }}>need retry</div>
                                    </div>

                                    <div>
                                        <div style={{ fontSize: '12px', color: '#71717a', marginBottom: '4px', textTransform: 'uppercase' }}>
                                            Success Rate
                                        </div>
                                        <div style={{
                                            fontSize: '28px',
                                            fontWeight: '700',
                                            color: parseFloat(deliveryRate) >= 95 ? '#22c55e' : parseFloat(deliveryRate) >= 80 ? '#f59e0b' : '#ef4444'
                                        }}>
                                            {deliveryRate}%
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#71717a' }}>last 24h</div>
                                    </div>
                                </div>

                                {/* Progress bar showing queue status */}
                                <div style={{ marginTop: '24px' }}>
                                    <div style={{
                                        height: '8px',
                                        borderRadius: '4px',
                                        background: '#1f1f24',
                                        overflow: 'hidden',
                                        display: 'flex'
                                    }}>
                                        {total > 0 ? (
                                            <>
                                                <div style={{
                                                    width: `${(queueStats.active / Math.max(total, 1)) * 100}%`,
                                                    background: '#3b82f6',
                                                    transition: 'width 0.3s ease'
                                                }} />
                                                <div style={{
                                                    width: `${(queueStats.waiting / Math.max(total, 1)) * 100}%`,
                                                    background: '#f59e0b',
                                                    transition: 'width 0.3s ease'
                                                }} />
                                                <div style={{
                                                    width: `${(queueStats.delayed / Math.max(total, 1)) * 100}%`,
                                                    background: '#a78bfa',
                                                    transition: 'width 0.3s ease'
                                                }} />
                                            </>
                                        ) : (
                                            <div style={{ width: '100%', background: '#22c55e' }} />
                                        )}
                                    </div>
                                    <div style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        marginTop: '8px',
                                        fontSize: '12px',
                                        color: '#71717a'
                                    }}>
                                        <span>{total} jobs in pipeline</span>
                                        <span>{total === 0 ? 'Queue is empty' : 'Processing...'}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Rate Limits Info */}
            <div className="card" style={{ marginTop: '24px' }}>
                <div className="card-header">
                    <h3 className="card-title">Rate Limits</h3>
                </div>
                <div className="card-body">
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px' }}>
                        {channels.map((channel) => (
                            <div key={channel.id} style={{
                                padding: '16px',
                                background: '#18181c',
                                borderRadius: '12px'
                            }}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    marginBottom: '12px'
                                }}>
                                    <span style={{ fontWeight: '500' }}>{channel.name.replace(' Queue', '')}</span>
                                    <span className={`badge ${channel.id}`}>{channel.id}</span>
                                </div>
                                <div style={{ fontSize: '13px', color: '#71717a' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                                        <span>Limit</span>
                                        <span style={{ color: '#f4f4f5' }}>
                                            {channel.id === 'email' ? '100' : channel.id === 'sms' ? '50' : '500'}/min
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span>Status</span>
                                        <span style={{ color: '#22c55e' }}>OK</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
