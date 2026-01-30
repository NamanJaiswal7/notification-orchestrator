import { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { format } from 'date-fns';

const COLORS = ['#22c55e', '#ef4444', '#f59e0b', '#3b82f6'];

export default function Dashboard({ socket }) {
    const [stats, setStats] = useState(null);
    const [hourlyData, setHourlyData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStats();
        fetchHourlyStats();

        // Listen for real-time updates
        socket.on('notification:created', () => fetchStats());
        socket.on('notification:updated', () => fetchStats());

        // Refresh every 30 seconds
        const interval = setInterval(fetchStats, 30000);

        return () => {
            socket.off('notification:created');
            socket.off('notification:updated');
            clearInterval(interval);
        };
    }, [socket]);

    const fetchStats = async () => {
        try {
            const res = await fetch('/api/stats');
            const data = await res.json();
            setStats(data);
        } catch (error) {
            console.error('Failed to fetch stats:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchHourlyStats = async () => {
        try {
            const res = await fetch('/api/stats/hourly?hours=24');
            const data = await res.json();

            const formatted = data.data.map(item => ({
                ...item,
                time: format(new Date(item.hour), 'HH:mm'),
            }));

            setHourlyData(formatted);
        } catch (error) {
            console.error('Failed to fetch hourly stats:', error);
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

    const pieData = stats ? [
        { name: 'Delivered', value: stats.summary.delivered },
        { name: 'Failed', value: stats.summary.failed },
        { name: 'Pending', value: stats.summary.pending },
        { name: 'Processing', value: stats.summary.processing },
    ].filter(d => d.value > 0) : [];

    return (
        <div className="fade-in">
            <header className="page-header">
                <h1 className="page-title">Dashboard</h1>
                <p className="page-subtitle">Monitor your notification delivery in real-time</p>
            </header>

            {/* Stats Grid */}
            <div className="stats-grid">
                <div className="stat-card success">
                    <div className="stat-header">
                        <span className="stat-label">Delivered</span>
                        <div className="stat-icon success">✓</div>
                    </div>
                    <div className="stat-value">{stats?.summary.delivered.toLocaleString() || 0}</div>
                    <div className="stat-change positive">
                        {stats?.summary.deliveryRate}% delivery rate
                    </div>
                </div>

                <div className="stat-card danger">
                    <div className="stat-header">
                        <span className="stat-label">Failed</span>
                        <div className="stat-icon danger">✕</div>
                    </div>
                    <div className="stat-value">{stats?.summary.failed.toLocaleString() || 0}</div>
                    <div className="stat-change negative">
                        Needs attention
                    </div>
                </div>

                <div className="stat-card warning">
                    <div className="stat-header">
                        <span className="stat-label">Pending</span>
                        <div className="stat-icon warning">⏳</div>
                    </div>
                    <div className="stat-value">{stats?.summary.pending.toLocaleString() || 0}</div>
                    <div className="stat-change">
                        In queue
                    </div>
                </div>

                <div className="stat-card info">
                    <div className="stat-header">
                        <span className="stat-label">Total (24h)</span>
                        <div className="stat-icon info">📊</div>
                    </div>
                    <div className="stat-value">{stats?.summary.total.toLocaleString() || 0}</div>
                    <div className="stat-change">
                        All channels
                    </div>
                </div>
            </div>

            {/* Charts Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', marginBottom: '32px' }}>
                {/* Hourly Chart */}
                <div className="card">
                    <div className="card-header">
                        <h3 className="card-title">Notifications Over Time (24h)</h3>
                    </div>
                    <div className="card-body">
                        <div className="chart-container">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={hourlyData}>
                                    <defs>
                                        <linearGradient id="colorDelivered" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="colorFailed" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                    <XAxis
                                        dataKey="time"
                                        stroke="#71717a"
                                        fontSize={12}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        stroke="#71717a"
                                        fontSize={12}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            background: '#1f1f24',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            borderRadius: '8px',
                                            fontSize: '13px'
                                        }}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="delivered"
                                        stroke="#22c55e"
                                        fillOpacity={1}
                                        fill="url(#colorDelivered)"
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="failed"
                                        stroke="#ef4444"
                                        fillOpacity={1}
                                        fill="url(#colorFailed)"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Status Distribution */}
                <div className="card">
                    <div className="card-header">
                        <h3 className="card-title">Status Distribution</h3>
                    </div>
                    <div className="card-body">
                        <div className="chart-container">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={pieData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={60}
                                        outerRadius={90}
                                        paddingAngle={2}
                                        dataKey="value"
                                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                        labelLine={false}
                                    >
                                        {pieData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        contentStyle={{
                                            background: '#1f1f24',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            borderRadius: '8px',
                                        }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            </div>

            {/* Channel Breakdown */}
            <div className="card">
                <div className="card-header">
                    <h3 className="card-title">Channel Performance</h3>
                </div>
                <div className="card-body">
                    <div className="queue-grid">
                        {['email', 'sms', 'push'].map((channel) => {
                            const channelStats = stats?.byChannel[channel] || { total: 0, delivered: 0, failed: 0 };
                            const deliveryRate = channelStats.total > 0
                                ? ((channelStats.delivered / channelStats.total) * 100).toFixed(1)
                                : 0;

                            return (
                                <div key={channel} className="queue-card">
                                    <div className="queue-title">
                                        <span className={`badge ${channel}`}>{channel.toUpperCase()}</span>
                                    </div>
                                    <div className="queue-stats">
                                        <div className="queue-stat">
                                            <div className="queue-stat-value" style={{ color: '#22c55e' }}>
                                                {channelStats.delivered}
                                            </div>
                                            <div>Delivered</div>
                                        </div>
                                        <div className="queue-stat">
                                            <div className="queue-stat-value" style={{ color: '#ef4444' }}>
                                                {channelStats.failed}
                                            </div>
                                            <div>Failed</div>
                                        </div>
                                        <div className="queue-stat">
                                            <div className="queue-stat-value" style={{ color: '#f59e0b' }}>
                                                {channelStats.pending}
                                            </div>
                                            <div>Pending</div>
                                        </div>
                                        <div className="queue-stat">
                                            <div className="queue-stat-value">
                                                {deliveryRate}%
                                            </div>
                                            <div>Success Rate</div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
