import { useState } from 'react';
import { useCerts } from '../../context/CertContext';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../data/mockData';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { useNavigate } from 'react-router-dom';

export default function AdminRenewals() {
    const { certifications, loading, error, refreshCertifications, updateCertification } = useCerts();
    const { getUserById } = useAuth();
    const navigate = useNavigate();
    const renewals = certifications.filter(c => c.status === 'renewal_pending');
    const [actionError, setActionError] = useState('');

    async function markComplete(cert) {
        setActionError('');
        const newExpiry = new Date(cert.expiryDate);
        newExpiry.setFullYear(newExpiry.getFullYear() + 2);
        const newDate = newExpiry.toISOString().split('T')[0];
        const result = await updateCertification(cert.id, {
            status: 'active',
            renewalStatus: null,
            expiryDate: newDate,
        });
        if (!result.success) {
            setActionError(result.error || 'Failed to mark certification as renewed.');
        }
    }

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">📋 Renewals</h1>
                    <p className="page-subtitle">{renewals.length} certifications pending renewal</p>
                </div>
            </div>
            <div className="card">
                {loading && <div style={{ color: 'var(--text-light)', marginBottom: 12 }}>Loading certifications...</div>}
                {(error || actionError) && (
                    <div style={{ marginBottom: 12 }}>
                        <div className="login-error" style={{ marginBottom: 8 }}>{actionError || error}</div>
                        <button className="btn btn-outline btn-sm" onClick={refreshCertifications}>Retry</button>
                    </div>
                )}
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
                        {renewals.length === 0 && (
                            <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--text-light)' }}>No renewals pending.</td></tr>
                        )}
                        {renewals.map(cert => {
                            const user = getUserById(cert.userId);
                            return (
                                <tr key={cert.id}>
                                    <td>
                                        <div style={{ fontWeight: 600, fontSize: 13 }}>{cert.name}</div>
                                        <div style={{ fontSize: 11, color: 'var(--text-light)' }}>{cert.issuer}</div>
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <div className="avatar" style={{ width: 28, height: 28, fontSize: 11, background: user?.color }}>{user?.initials}</div>
                                            <span style={{ fontSize: 13 }}>{user?.name}</span>
                                        </div>
                                    </td>
                                    <td style={{ color: 'var(--text-light)', fontSize: 13 }}>{cert.category}</td>
                                    <td style={{ fontSize: 13 }}>{formatDate(cert.expiryDate)}</td>
                                    <td><StatusBadge status={cert.status} /></td>
                                    <td>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            <button
                                                className="btn btn-primary btn-sm"
                                                onClick={() => markComplete(cert)}
                                            >✅ Mark Renewed</button>
                                            <button
                                                className="btn-icon"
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
    );
}
