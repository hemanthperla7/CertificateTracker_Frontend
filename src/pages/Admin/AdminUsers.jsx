import { useEffect, useMemo, useState } from 'react';
import { useCerts } from '../../context/CertContext';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../data/mockData';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useNavigate } from 'react-router-dom';

export default function AdminUsers() {
    const { certifications } = useCerts();
    const { users, fetchUsers, deleteUser, sendBulkEmail } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedUserIds, setSelectedUserIds] = useState([]);
    const [mailForm, setMailForm] = useState({
        title: 'Certification Update',
        message: '',
    });
    const [mailStatus, setMailStatus] = useState('');
    const [isSending, setIsSending] = useState(false);

    const regularUsers = useMemo(() => users.filter(u => u.role === 'user'), [users]);

    useEffect(() => {
        let mounted = true;

        async function loadUsers() {
            setLoading(true);
            setError('');
            const result = await fetchUsers();
            if (!mounted) return;

            if (!result.success) {
                setError(result.error);
            }
            setLoading(false);
        }

        loadUsers();
        return () => {
            mounted = false;
        };
    }, []);

    function toggleUserSelection(userId) {
        setSelectedUserIds(prev =>
            prev.includes(userId)
                ? prev.filter(id => id !== userId)
                : [...prev, userId]
        );
    }

    function toggleSelectAll() {
        const allIds = regularUsers.map(user => user.id);
        const allSelected = allIds.length > 0 && allIds.every(id => selectedUserIds.includes(id));
        setSelectedUserIds(allSelected ? [] : allIds);
    }

    function getUserCerts(userId) {
        return certifications.filter(c => String(c.userId) === String(userId));
    }

    async function handleDeleteUser(userId, userName) {
        const confirmed = window.confirm(`Delete user ${userName}?`);
        if (!confirmed) return;

        const result = await deleteUser(userId);
        if (!result.success) {
            setError(result.error);
            return;
        }

        setSelectedUserIds(prev => prev.filter(id => id !== userId));
    }

    async function handleSendEmail(e) {
        e.preventDefault();
        setMailStatus('');
        setError('');

        if (selectedUserIds.length === 0) {
            setError('Select at least one user to send email.');
            return;
        }

        if (!mailForm.title.trim() || !mailForm.message.trim()) {
            setError('Email subject and message are required.');
            return;
        }

        setIsSending(true);
        const result = await sendBulkEmail({
            userIds: selectedUserIds,
            title: mailForm.title.trim(),
            message: mailForm.message.trim(),
        });
        setIsSending(false);

        if (!result.success) {
            setError(result.error);
            return;
        }

        const sentCount = result.result?.totalSent ?? selectedUserIds.length;
        setMailStatus(`Email sent successfully to ${sentCount} user(s).`);
    }

    const allSelected = regularUsers.length > 0 && regularUsers.every(user => selectedUserIds.includes(user.id));

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Users</h1>
                    <p className="page-subtitle">Manage platform users and their certifications</p>
                </div>
            </div>

            <div className="card" style={{ marginBottom: 20 }}>
                <h3 style={{ marginTop: 0 }}>Send Real-Time Email</h3>
                <p style={{ marginTop: 0, color: 'var(--text-light)', fontSize: 13 }}>
                    Select users and send an email instantly via backend notification channel.
                </p>
                <form onSubmit={handleSendEmail}>
                    <div className="form-group" style={{ marginBottom: 12 }}>
                        <label>Email Subject</label>
                        <input
                            type="text"
                            className="form-control"
                            value={mailForm.title}
                            onChange={e => setMailForm(prev => ({ ...prev, title: e.target.value }))}
                            placeholder="Enter subject"
                            required
                        />
                    </div>
                    <div className="form-group" style={{ marginBottom: 12 }}>
                        <label>Message</label>
                        <textarea
                            className="form-control"
                            rows={4}
                            value={mailForm.message}
                            onChange={e => setMailForm(prev => ({ ...prev, message: e.target.value }))}
                            placeholder="Write your email message"
                            required
                        />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        <span style={{ color: 'var(--text-light)', fontSize: 13 }}>
                            Selected users: {selectedUserIds.length}
                        </span>
                        <button className="btn btn-primary" type="submit" disabled={isSending}>
                            {isSending ? 'Sending...' : 'Send Email To Selected Users'}
                        </button>
                    </div>
                </form>
                {mailStatus && <div style={{ marginTop: 10, color: '#22C55E', fontWeight: 600 }}>{mailStatus}</div>}
                {error && <div className="login-error" style={{ marginTop: 10 }}>{error}</div>}
            </div>

            <div className="card">
                {loading ? (
                    <div style={{ color: 'var(--text-light)' }}>Loading users...</div>
                ) : (
                <table>
                    <thead>
                        <tr>
                            <th>
                                <input
                                    type="checkbox"
                                    checked={allSelected}
                                    onChange={toggleSelectAll}
                                    aria-label="Select all users"
                                />
                            </th>
                            <th>User</th>
                            <th>Email</th>
                            <th>Total Certs</th>
                            <th>Active</th>
                            <th>Expiring</th>
                            <th>Expired</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {regularUsers.map(user => {
                            const uCerts = getUserCerts(user.id);
                            const active = uCerts.filter(c => c.status === 'active').length;
                            const expiring = uCerts.filter(c => c.status === 'expiring').length;
                            const expired = uCerts.filter(c => c.status === 'expired').length;
                            return (
                                <tr key={user.id}>
                                    <td>
                                        <input
                                            type="checkbox"
                                            checked={selectedUserIds.includes(user.id)}
                                            onChange={() => toggleUserSelection(user.id)}
                                            aria-label={`Select ${user.name}`}
                                        />
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <div className="avatar" style={{ background: user.color }}>{user.initials}</div>
                                            <span style={{ fontWeight: 600, fontSize: 14 }}>{user.name}</span>
                                        </div>
                                    </td>
                                    <td style={{ color: 'var(--text-light)', fontSize: 13 }}>{user.email}</td>
                                    <td><span style={{ fontWeight: 700, fontSize: 16 }}>{uCerts.length}</span></td>
                                    <td><span style={{ color: '#22C55E', fontWeight: 600 }}>{active}</span></td>
                                    <td><span style={{ color: '#F59E0B', fontWeight: 600 }}>{expiring}</span></td>
                                    <td><span style={{ color: '#EF4444', fontWeight: 600 }}>{expired}</span></td>
                                    <td>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            <button
                                                className="btn btn-outline btn-sm"
                                                onClick={() => navigate('/admin/certifications')}
                                            >
                                                View Certs
                                            </button>
                                            <button
                                                className="btn btn-outline btn-sm"
                                                onClick={() => handleDeleteUser(user.id, user.name)}
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                )}
            </div>

            {regularUsers.map(user => {
                const uCerts = getUserCerts(user.id);
                return (
                    <div key={user.id} className="card" style={{ marginTop: 20 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
                            <div className="avatar" style={{ background: user.color }}>{user.initials}</div>
                            <div>
                                <div style={{ fontWeight: 700, fontSize: 15 }}>{user.name}</div>
                                <div style={{ color: 'var(--text-light)', fontSize: 13 }}>{user.email}</div>
                            </div>
                        </div>
                        <table>
                            <thead>
                                <tr>
                                    <th>Certification</th>
                                    <th>Category</th>
                                    <th>Expiry</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {uCerts.map(cert => (
                                    <tr key={cert.id}>
                                        <td>
                                            <div style={{ fontWeight: 600, fontSize: 13 }}>{cert.name}</div>
                                            <div style={{ fontSize: 11, color: 'var(--text-light)' }}>{cert.issuer}</div>
                                        </td>
                                        <td style={{ color: 'var(--text-light)', fontSize: 13 }}>{cert.category}</td>
                                        <td style={{ fontSize: 13 }}>{formatDate(cert.expiryDate)}</td>
                                        <td><StatusBadge status={cert.status} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                );
            })}
        </div>
    );
}
