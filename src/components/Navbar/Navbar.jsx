import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCerts } from '../../context/CertContext';
import './Navbar.css';

function getDaysLeft(expiryDate) {
    const today = new Date();
    const expiry = new Date(expiryDate);
    const diffMs = expiry - today;
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export default function Navbar() {
    const { currentUser, logout } = useAuth();
    const { certifications } = useCerts();
    const navigate = useNavigate();

    const notifications = useMemo(() => {
        const scoped = currentUser?.role === 'admin'
            ? certifications
            : certifications.filter(c => c.userId === currentUser?.id);

        return scoped
            .filter(c => c.status === 'expiring')
            .map(cert => ({
                id: `${cert.id}_${cert.expiryDate}`,
                daysLeft: getDaysLeft(cert.expiryDate),
            }));
    }, [certifications, currentUser?.id, currentUser?.role]);

    function handleLogout() {
        logout();
        navigate('/login');
    }

    return (
        <header className="navbar">
            <div className="navbar-left">
                <span className="navbar-brand">🏆 Certification Tracker</span>
            </div>
            <div className="navbar-right">
                {currentUser?.role === 'admin' && (
                    <button className="notif-dashboard-btn" onClick={() => navigate('/admin')}>
                        📨 Notifications
                        {notifications.length > 0 && (
                            <span className="notif-badge">{notifications.length > 9 ? '9+' : notifications.length}</span>
                        )}
                    </button>
                )}

                <span className="navbar-username">{currentUser?.name}</span>
                <div className="avatar" style={{ background: currentUser?.color }}>
                    {currentUser?.initials}
                </div>
                <button className="btn-logout" onClick={handleLogout}>
                    🚪 Logout
                </button>
            </div>
        </header>
    );
}
