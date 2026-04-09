import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCerts } from '../../context/CertContext';
import { useAuth } from '../../context/AuthContext';
import CertCard from '../../components/CertCard/CertCard';

export default function UserCertifications({ filterStatus }) {
    const { currentUser } = useAuth();
    const { getCertsByUser, loading, error, refreshCertifications, updateCertification, deleteCertification } = useCerts();
    const navigate = useNavigate();

    const allCerts = getCertsByUser(currentUser?.id);
    const [search, setSearch] = useState('');
    const [actionError, setActionError] = useState('');
    const isActiveLike = cert => cert.status === 'active' || cert.status === 'expiring';

    const certs = useMemo(() => {
        let list = allCerts;

        if (filterStatus === 'active') {
            // Active means currently valid, so include expiring certificates too.
            list = allCerts.filter(isActiveLike);
        } else if (filterStatus) {
            list = allCerts.filter(c => c.status === filterStatus);
        }

        if (search) {
            list = list.filter(c =>
                c.name.toLowerCase().includes(search.toLowerCase()) ||
                c.issuer.toLowerCase().includes(search.toLowerCase())
            );
        }
        return list;
    }, [allCerts, filterStatus, search]);

    const titleMap = {
        active: '✅ Active Certifications',
        expiring: '⏰ Expiring Soon',
        expired: '🔴 Expired Certifications',
        undefined: 'My Certifications',
        null: 'My Certifications',
    };

    const title = titleMap[filterStatus] ?? 'My Certifications';

    async function handleRenew(cert) {
        setActionError('');
        const result = await updateCertification(cert.id, { status: 'renewal_pending', renewalStatus: 'pending' });
        if (!result.success) {
            setActionError(result.error || 'Failed to update certification status.');
        }
    }

    async function handleDelete(cert) {
        setActionError('');
        const confirmed = window.confirm(`Delete certificate "${cert.name}"?`);
        if (!confirmed) return;

        const result = await deleteCertification(cert.id);
        if (!result.success) {
            setActionError(result.error || 'Failed to delete certification.');
        }
    }

    function handleView(cert) {
        if (cert.credentialUrl) {
            window.open(cert.credentialUrl, '_blank', 'noopener,noreferrer');
            return;
        }

        window.alert(
            `Certification: ${cert.name}\nIssuer: ${cert.issuer}\nIssue Date: ${cert.issueDate}\nExpiry Date: ${cert.expiryDate}\nStatus: ${cert.status}`
        );
    }

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">{title}</h1>
                    <p className="page-subtitle">{certs.length} certification{certs.length !== 1 ? 's' : ''}</p>
                </div>
                <button className="btn btn-primary" onClick={() => navigate('/user/add-certification')}>
                    + Add New
                </button>
            </div>

            <div style={{ marginBottom: 20 }}>
                <input
                    className="form-control"
                    style={{ maxWidth: 380 }}
                    placeholder="🔍 Search certifications..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
            </div>

            {loading && <div className="card" style={{ marginBottom: 20, color: 'var(--text-light)' }}>Loading certifications...</div>}
            {(error || actionError) && (
                <div className="card" style={{ marginBottom: 20 }}>
                    <div className="login-error" style={{ marginBottom: 8 }}>{actionError || error}</div>
                    <button className="btn btn-outline btn-sm" onClick={refreshCertifications}>Retry</button>
                </div>
            )}

            {certs.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-light)' }}>
                    No certifications found.{' '}
                    <span
                        className="view-all"
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate('/user/add-certification')}
                    >
                        Add one now →
                    </span>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 18 }}>
                    {certs.map(cert => (
                        <CertCard
                            key={cert.id}
                            cert={cert}
                            onRenew={handleRenew}
                            onDelete={handleDelete}
                            onEdit={() => navigate(`/user/edit-certification/${cert.id}`)}
                            onView={handleView}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
