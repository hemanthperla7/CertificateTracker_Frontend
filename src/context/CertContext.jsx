import { createContext, useContext, useEffect, useState } from 'react';
import { computeStatus } from '../data/mockData';
import { useAuth } from './AuthContext';

const CertContext = createContext(null);

function unwrapApiData(payload) {
    if (payload && typeof payload === 'object' && !Array.isArray(payload) && 'data' in payload) {
        return payload.data;
    }
    return payload;
}

function toDateOnly(value) {
    if (!value) return '';
    const str = String(value);
    return str.includes('T') ? str.split('T')[0] : str;
}

function normalizeStatus(rawStatus, expiryDate) {
    if (rawStatus) {
        const cleaned = String(rawStatus).toLowerCase();
        if (cleaned === 'renewalpending') return 'renewal_pending';
        if (cleaned === 'renewal_pending') return 'renewal_pending';
        return cleaned;
    }
    if (!expiryDate) return 'active';
    return computeStatus(expiryDate);
}

function normalizeCertification(raw) {
    if (!raw) return null;

    const id = raw.id ?? raw.certificationId;
    if (id === undefined || id === null) return null;

    const issueDate = toDateOnly(raw.issueDate ?? raw.issuedDate);
    const expiryDate = toDateOnly(raw.expiryDate ?? raw.expirationDate);
    const userId = raw.userId ?? raw.user?.id ?? raw.userID;

    return {
        id: String(id),
        userId: userId == null ? '' : String(userId),
        name: raw.name ?? raw.title ?? raw.certificationName ?? '',
        issuer: raw.issuer ?? raw.organization ?? '',
        certNumber: raw.certNumber ?? raw.certificateNumber ?? '',
        category: raw.category ?? 'Other',
        issueDate,
        expiryDate,
        status: normalizeStatus(raw.status, expiryDate),
        renewalStatus: raw.renewalStatus ?? null,
        credentialUrl: raw.credentialUrl ?? raw.credentialURL ?? '',
        notes: raw.notes ?? '',
    };
}

function toBackendPayload(certification) {
    const computedStatus = certification.status || computeStatus(certification.expiryDate);
    return {
        userId: certification.userId ? Number(certification.userId) : null,
        title: certification.name,
        organization: certification.issuer,
        issueDate: certification.issueDate,
        expiryDate: certification.expiryDate,
        status: computedStatus,
    };
}

export function CertProvider({ children }) {
    const { currentUser, users, apiRequest } = useAuth();
    const [certifications, setCertifications] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    async function refreshCertifications() {
        if (!currentUser) {
            setCertifications([]);
            return { success: true, certifications: [] };
        }

        setLoading(true);
        setError('');

        try {
            let data = [];

            if (currentUser.role === 'admin') {
                const sourceUsers = users.length > 0
                    ? users
                    : await apiRequest('/api/users', { method: 'GET' });

                const userIds = [...new Set((Array.isArray(sourceUsers) ? sourceUsers : [])
                    .filter(user => user?.id != null && String(user.role || '').toLowerCase() === 'user')
                    .map(u => u?.id)
                    .filter(id => id != null))];

                if (userIds.length === 0) {
                    setCertifications([]);
                    return { success: true, certifications: [] };
                }

                const allUserCerts = await Promise.all(
                    userIds.map(userId =>
                        apiRequest(`/api/certifications/user/${encodeURIComponent(userId)}`, { method: 'GET' })
                            .catch(() => [])
                    )
                );

                data = allUserCerts.flatMap(list => (Array.isArray(list) ? list : []));
            } else {
                const response = await apiRequest(`/api/certifications/user/${encodeURIComponent(currentUser.id)}`, { method: 'GET' });
                const pageData = unwrapApiData(response);
                data = Array.isArray(pageData) ? pageData : [];
            }

            const normalized = (Array.isArray(data) ? data : [])
                .map(normalizeCertification)
                .filter(Boolean);

            setCertifications(normalized);
            return { success: true, certifications: normalized };
        } catch (err) {
            const message = err?.message || 'Unable to load certifications';
            setError(message);
            setCertifications([]);
            return { success: false, error: message };
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        refreshCertifications();
    }, [currentUser?.id, currentUser?.role, users.length]);

    async function addCertification(cert) {
        try {
            const payload = toBackendPayload(cert);
            const formData = new FormData();
            formData.append('title', payload.title || '');
            formData.append('organization', payload.organization || '');
            formData.append('issueDate', payload.issueDate || '');
            if (payload.expiryDate) {
                formData.append('expiryDate', payload.expiryDate);
            }
            formData.append('status', payload.status || 'active');
            formData.append('userId', String(payload.userId || cert.userId || ''));

            const response = await apiRequest('/api/certifications', {
                method: 'POST',
                body: formData,
            });
            const saved = normalizeCertification(unwrapApiData(response));

            await refreshCertifications();
            return { success: true, certification: saved || null };
        } catch (err) {
            const message = err?.message || 'Unable to add certification';
            setError(message);
            return { success: false, error: message };
        }
    }

    async function updateCertification(id, updates) {
        const target = certifications.find(c => c.id === String(id));
        const merged = { ...(target || {}), ...updates, id: String(id) };

        try {
            const payload = toBackendPayload(merged);
            const response = await apiRequest(`/api/certifications/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
            });
            const updated = normalizeCertification(unwrapApiData(response)) || merged;

            await refreshCertifications();
            return { success: true, certification: updated };
        } catch (err) {
            const message = err?.message || 'Unable to update certification';
            setError(message);
            return { success: false, error: message };
        }
    }

    async function deleteCertification(id) {
        try {
            await apiRequest(`/api/certifications/${id}`, { method: 'DELETE' });
            setCertifications(prev => prev.filter(c => c.id !== String(id)));
            await refreshCertifications();
            return { success: true };
        } catch (err) {
            const message = err?.message || 'Unable to delete certification';
            setError(message);
            return { success: false, error: message };
        }
    }

    function getCertsByUser(userId) {
        return certifications.filter(c => String(c.userId) === String(userId));
    }

    function getAllCerts() {
        return certifications;
    }

    return (
        <CertContext.Provider
            value={{
                certifications,
                loading,
                error,
                refreshCertifications,
                addCertification,
                updateCertification,
                deleteCertification,
                getCertsByUser,
                getAllCerts,
            }}
        >
            {children}
        </CertContext.Provider>
    );
}

export function useCerts() {
    return useContext(CertContext);
}
