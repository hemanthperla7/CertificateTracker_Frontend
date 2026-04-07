import { useState } from 'react';
import { useCerts } from '../../context/CertContext';
import { useAuth } from '../../context/AuthContext';
import { formatDate, getDaysLeft } from '../../data/mockData';
import { useNavigate } from 'react-router-dom';

export default function AdminExpired() {
    const { certifications, loading, error, refreshCertifications, updateCertification } = useCerts();
    const { getUserById } = useAuth();
    const navigate = useNavigate();
    const expired = certifications.filter(c => c.status === 'expired');
    const [actionError, setActionError] = useState('');

    async function handleRenew(certId) {
        setActionError('');
        const result = await updateCertification(certId, { status: 'renewal_pending', renewalStatus: 'pending' });
        if (!result.success) {
            setActionError(result.error || 'Failed to move certification to renewal.');
        }
    }

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">🔴 Expired Certifications</h1>
                    <p className="page-subtitle">{expired.length} certifications have expired</p>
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
                            <th>Expired On</th>
                            <th>Days Ago</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {expired.length === 0 && (
                            <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--text-light)' }}>No expired certifications.</td></tr>
                        )}
                        {expired.map(cert => {
                            const user = getUserById(cert.userId);
                            const daysAgo = Math.abs(getDaysLeft(cert.expiryDate));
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
                                    <td>
                                        <span style={{ color: '#B91C1C', fontWeight: 700, fontSize: 13 }}>Expired {daysAgo}d ago</span>
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            <button
                                                className="btn btn-warning btn-sm"
                                                onClick={() => handleRenew(cert.id)}
                                            >🔄 Renew</button>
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
