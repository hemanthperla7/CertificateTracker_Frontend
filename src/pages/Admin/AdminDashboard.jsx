import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { useCerts } from '../../context/CertContext';
import { useAuth } from '../../context/AuthContext';
import StatsCard from '../../components/StatsCard/StatsCard';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { formatDate, getDaysLeft } from '../../data/mockData';
import './AdminDashboard.css';

const COLORS = ['#22C55E', '#F59E0B', '#EF4444', '#38BDF8'];

export default function AdminDashboard() {
    const { certifications, loading, error, refreshCertifications, deleteCertification } = useCerts();
    const { users, getUserById, sendBulkEmail } = useAuth();
    const navigate = useNavigate();
    const [sentLog, setSentLog] = useState(() => {
        try {
            const stored = localStorage.getItem('certifypro_admin_notification_sent');
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    });
    const [emailFeedback, setEmailFeedback] = useState('');
    const [sendingReminderId, setSendingReminderId] = useState(null);

    const isActiveValid = cert => cert.status === 'active' || cert.status === 'expiring';

    const stats = useMemo(() => {
        const total = certifications.length;
        const active = certifications.filter(isActiveValid).length;
        const expiring = certifications.filter(c => c.status === 'expiring').length;
        const expired = certifications.filter(c => c.status === 'expired').length;
        const renewal = certifications.filter(c => c.status === 'renewal_pending').length;
        return { total, active, expiring, expired, renewal };
    }, [certifications]);

    const pieData = [
        { name: 'Active', value: stats.active },
        { name: 'Expiring Soon', value: stats.expiring },
        { name: 'Expired', value: stats.expired },
        { name: 'Renewal Pending', value: stats.renewal },
    ];

    const attentionCerts = useMemo(() =>
        certifications
            .filter(c => c.status !== 'active')
            .slice(0, 8),
        [certifications]
    );

    const reminderCerts = useMemo(() =>
        certifications
            .filter(c => c.status === 'expiring')
            .map(cert => {
                const user = getUserById(cert.userId);
                const daysLeft = getDaysLeft(cert.expiryDate);
                return {
                    cert,
                    user,
                    daysLeft,
                    id: `${cert.id}_${cert.expiryDate}`,
                };
            })
            .sort((a, b) => a.daysLeft - b.daysLeft),
        [certifications, getUserById]
    );

    const sentNotifications = reminderCerts.filter(item => sentLog.includes(item.id));
    const unsentNotifications = reminderCerts.filter(item => !sentLog.includes(item.id));

    const regularUsers = users.filter(u => u.role === 'user');

    const today = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const dateStr = today.toLocaleDateString('en-US', options);

    async function handleDelete(id) {
        if (window.confirm('Delete this certification?')) {
            const result = await deleteCertification(id);
            if (!result.success) {
                setEmailFeedback(result.error || 'Failed to delete certification.');
            }
        }
    }

    function persistSent(next) {
        setSentLog(next);
        localStorage.setItem('certifypro_admin_notification_sent', JSON.stringify(next));
    }

    async function sendReminder(item) {
        if (!item.user?.id) return;

        setEmailFeedback('');
        setSendingReminderId(item.id);

        const result = await sendBulkEmail({
            userIds: [item.user.id],
            title: `Certification reminder: ${item.cert.name}`,
            message:
                `Hi ${item.user.name},\n\n` +
                `This is a reminder that your certification is expiring soon.\n\n` +
                `Certification: ${item.cert.name}\n` +
                `Issuer: ${item.cert.issuer}\n` +
                `Expiry Date: ${formatDate(item.cert.expiryDate)}\n` +
                `Days Left: ${item.daysLeft}\n\n` +
                `Please review and renew it as needed.\n\nRegards,\nAdmin`,
        });

        if (result.success) {
            persistSent(Array.from(new Set([...sentLog, item.id])));
            setEmailFeedback(`Email sent to ${item.user.name}.`);
        } else {
            setEmailFeedback(result.error || `Failed to send email to ${item.user.name}.`);
        }

        setSendingReminderId(null);
    }

    async function sendNextReminder() {
        const nextUnsent = unsentNotifications[0];
        if (nextUnsent) {
            await sendReminder(nextUnsent);
        }
    }

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Admin Dashboard</h1>
                    <p className="page-subtitle">{dateStr}</p>
                </div>
                <button className="btn btn-primary" onClick={() => navigate('/admin/add-certification')}>
                    + Add Certification
                </button>
            </div>

            {loading && (
                <div className="card" style={{ marginBottom: 20, color: 'var(--text-light)' }}>
                    Loading certification data...
                </div>
            )}

            {error && (
                <div className="card" style={{ marginBottom: 20 }}>
                    <div className="login-error" style={{ marginBottom: 10 }}>{error}</div>
                    <button className="btn btn-outline btn-sm" onClick={refreshCertifications}>Retry</button>
                </div>
            )}

            <div className="card notif-panel-card">
                <div className="card-header-row">
                    <div>
                        <h3 className="card-title">📨 Expiry Reminders</h3>
                        <p className="notif-panel-subtitle">Send reminder emails to users with expiring certifications directly from the admin dashboard.</p>
                    </div>
                    <button className="btn btn-primary" onClick={sendNextReminder} disabled={unsentNotifications.length === 0}>
                        Send next expiry reminder
                    </button>
                </div>

                <div className="notif-panel-stats">
                    <div className="notif-panel-stat">
                        <span className="notif-panel-stat-value">{reminderCerts.length}</span>
                        <span className="notif-panel-stat-label">Total reminders</span>
                    </div>
                    <div className="notif-panel-stat">
                        <span className="notif-panel-stat-value">{unsentNotifications.length}</span>
                        <span className="notif-panel-stat-label">Pending emails</span>
                    </div>
                    <div className="notif-panel-stat">
                        <span className="notif-panel-stat-value">{sentNotifications.length}</span>
                        <span className="notif-panel-stat-label">Sent emails</span>
                    </div>
                </div>
                {emailFeedback && (
                    <div
                        style={{
                            marginTop: 10,
                            marginBottom: 10,
                            color: emailFeedback.toLowerCase().includes('failed') ? '#EF4444' : '#22C55E',
                            fontWeight: 600,
                        }}
                    >
                        {emailFeedback}
                    </div>
                )}

                <div className="notif-panel-table-wrap">
                    <table className="notif-panel-table">
                        <thead>
                            <tr>
                                <th>Certification</th>
                                <th>User</th>
                                <th>Days Left</th>
                                <th>Status</th>
                                <th>Email</th>
                            </tr>
                        </thead>
                        <tbody>
                            {reminderCerts.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="empty-row">No expiring certifications found.</td>
                                </tr>
                            )}
                            {reminderCerts.map(item => {
                                const sent = sentLog.includes(item.id);
                                return (
                                    <tr key={item.id}>
                                        <td>
                                            <div className="notif-cert-name">{item.cert.name}</div>
                                            <div className="notif-cert-issuer">{item.cert.issuer}</div>
                                        </td>
                                        <td>
                                            <div className="notif-user-cell">
                                                <div className="avatar avatar-sm" style={{ background: item.user?.color }}>
                                                    {item.user?.initials}
                                                </div>
                                                <div>
                                                    <div className="notif-user-name">{item.user?.name}</div>
                                                    <div className="notif-user-email">{item.user?.email}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <span className={`notif-days-left ${item.daysLeft <= 14 ? 'urgent' : ''}`}>
                                                {item.daysLeft} days
                                            </span>
                                        </td>
                                        <td><StatusBadge status={item.cert.status} /></td>
                                        <td>
                                            <div className="notif-email-actions">
                                                <button
                                                    className="btn btn-outline btn-sm"
                                                    onClick={() => sendReminder(item)}
                                                    disabled={!item.user?.email || sendingReminderId === item.id}
                                                >
                                                    {sendingReminderId === item.id ? 'Sending...' : sent ? 'Resend Email' : 'Send Email'}
                                                </button>
                                                <span className={`notif-sent-state ${sent ? 'sent' : 'pending'}`}>
                                                    {sent ? 'Sent' : 'Pending'}
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Stats Row */}
            <div className="stats-row">
                <StatsCard icon="📋" value={stats.total} label="Total Certs" color="#6C63FF" />
                <StatsCard icon="✅" value={stats.active} label="Active Valid" color="#22C55E" />
                <StatsCard icon="⏰" value={stats.expiring} label="Expiring Soon" color="#F59E0B" />
                <StatsCard icon="❌" value={stats.expired} label="Expired" color="#EF4444" />
                <StatsCard icon="🔄" value={stats.renewal} label="Renewal Pending" color="#38BDF8" />
            </div>

            {/* Middle Section */}
            <div className="dashboard-mid">
                {/* Donut Chart */}
                <div className="card chart-card">
                    <h3 className="card-title">Certification Status Overview</h3>
                    <div className="chart-area">
                        <ResponsiveContainer width={200} height={200}>
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={90}
                                    dataKey="value"
                                    paddingAngle={2}
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={index} fill={COLORS[index]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="chart-center-text">Total</div>
                        <div className="chart-legend">
                            {pieData.map((d, i) => (
                                <div key={d.name} className="legend-row">
                                    <span className="legend-dot" style={{ background: COLORS[i] }} />
                                    <span className="legend-name">{d.name}</span>
                                    <span className="legend-val">{d.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Users Card */}
                <div className="card users-card">
                    <div className="card-header-row">
                        <h3 className="card-title">👥 Users</h3>
                        <Link to="/admin/users" className="view-all">View All</Link>
                    </div>
                    {regularUsers.map(user => {
                        const count = certifications.filter(c => c.userId === user.id).length;
                        return (
                            <div key={user.id} className="user-row">
                                <div className="avatar" style={{ background: user.color }}>{user.initials}</div>
                                <div className="user-info">
                                    <div className="user-name">{user.name}</div>
                                    <div className="user-email">{user.email}</div>
                                </div>
                                <span className="cert-count-badge">{count} certs</span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Attention Table */}
            <div className="card attention-card">
                <div className="card-header-row">
                    <h3 className="card-title">⚠️ Attention Required</h3>
                    <Link to="/admin/certifications" className="view-all">View All →</Link>
                </div>
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Certification</th>
                                <th>User</th>
                                <th>Category</th>
                                <th>Expiry Date</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {attentionCerts.map(cert => {
                                const user = getUserById(cert.userId);
                                const daysLeft = getDaysLeft(cert.expiryDate);
                                const expired = daysLeft < 0;
                                return (
                                    <tr key={cert.id}>
                                        <td>
                                            <div className="cert-name-cell">{cert.name}</div>
                                            <div className="cert-issuer-cell">{cert.issuer}</div>
                                        </td>
                                        <td>
                                            <div className="user-cell">
                                                <div className="avatar avatar-sm" style={{ background: user?.color }}>{user?.initials}</div>
                                                {user?.name}
                                            </div>
                                        </td>
                                        <td className="text-light">{cert.category}</td>
                                        <td>{formatDate(cert.expiryDate)}</td>
                                        <td><StatusBadge status={cert.status} /></td>
                                        <td>
                                            <div className="action-row">
                                                <span
                                                    className={`days-badge ${expired ? 'days-expired' : cert.status === 'expiring' ? 'days-expiring' : 'days-pending'}`}
                                                >
                                                    {expired
                                                        ? `Expired ${Math.abs(daysLeft)}d ago`
                                                        : cert.status === 'renewal_pending'
                                                            ? `${daysLeft}d left`
                                                            : `⚠ ${daysLeft}d left`}
                                                </span>
                                                <button
                                                    className="btn-icon"
                                                    title="Delete"
                                                    onClick={() => handleDelete(cert.id)}
                                                >🗑</button>
                                                <button
                                                    className="btn-icon"
                                                    title="Edit"
                                                    onClick={() => navigate(`/admin/edit-certification/${cert.id}`)}
                                                >✏️</button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
