import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import './Notifications.css';

function formatTimestamp(value) {
    if (!value) return '-';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export default function Notifications() {
    const { currentUser, apiRequest } = useAuth();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');

    async function loadNotifications() {
        if (!currentUser?.id) return;

        setLoading(true);
        setError('');
        try {
            const response = await apiRequest(`/api/notifications/user/${currentUser.id}`, {
                method: 'GET',
            });
            const list = Array.isArray(response) ? response : [];
            setItems(list);
        } catch (err) {
            setError(err?.message || 'Unable to fetch notifications');
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadNotifications();

        const timer = setInterval(() => {
            loadNotifications();
        }, 30000);

        return () => clearInterval(timer);
    }, [currentUser?.id]);

    async function markAsRead(id) {
        setActionError('');
        try {
            await apiRequest(`/api/notifications/${id}/read`, { method: 'PUT' });
            setItems(prev => prev.map(item => (item.id === id ? { ...item, read: true, isRead: true } : item)));
        } catch (err) {
            setActionError(err?.message || 'Unable to mark notification as read');
        }
    }

    async function deleteNotification(id) {
        setActionError('');
        try {
            await apiRequest(`/api/notifications/${id}`, { method: 'DELETE' });
            setItems(prev => prev.filter(item => item.id !== id));
        } catch (err) {
            setActionError(err?.message || 'Unable to delete notification');
        }
    }

    const unreadCount = useMemo(
        () => items.filter(item => item.isRead === false || item.read === false).length,
        [items]
    );

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Notifications</h1>
                    <p className="page-subtitle">{unreadCount} unread notification(s)</p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={loadNotifications}>
                    Refresh
                </button>
            </div>

            {loading && (
                <div className="card" style={{ color: 'var(--text-light)' }}>
                    Loading notifications...
                </div>
            )}

            {(error || actionError) && (
                <div className="card" style={{ marginTop: 12 }}>
                    <div className="login-error" style={{ marginBottom: 10 }}>
                        {actionError || error}
                    </div>
                    <button className="btn btn-outline btn-sm" onClick={loadNotifications}>
                        Retry
                    </button>
                </div>
            )}

            <div className="notif-list-wrap">
                {items.length === 0 && !loading ? (
                    <div className="card notif-empty">No notifications yet.</div>
                ) : (
                    items.map(item => {
                        const isUnread = item.isRead === false || item.read === false;
                        return (
                            <div className={`card notif-item ${isUnread ? 'unread' : ''}`} key={item.id}>
                                <div className="notif-item-header">
                                    <h3>{item.title || 'Notification'}</h3>
                                    <span className="notif-time">{formatTimestamp(item.createdAt)}</span>
                                </div>
                                <p className="notif-message">{item.message}</p>
                                <div className="notif-actions">
                                    <span className={`notif-badge ${isUnread ? 'unread' : 'read'}`}>
                                        {isUnread ? 'Unread' : 'Read'}
                                    </span>
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        {isUnread && (
                                            <button className="btn btn-outline btn-sm" onClick={() => markAsRead(item.id)}>
                                                Mark as Read
                                            </button>
                                        )}
                                        <button className="btn btn-outline btn-sm" onClick={() => deleteNotification(item.id)}>
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}