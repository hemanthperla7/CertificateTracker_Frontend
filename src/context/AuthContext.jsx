import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://certificatetrackerbackend-production.up.railway.app').replace(/\/$/, '');
const AUTH_STORAGE_KEY = 'certifypro_auth';
const CURRENT_USER_STORAGE_KEY = 'certifypro_current_user';
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;

const AVATAR_COLORS = ['#7C6EE3', '#6B8EDE', '#22C55E', '#F59E0B', '#EF4444', '#0EA5E9'];

function safeParse(jsonValue, fallback) {
    try {
        return jsonValue ? JSON.parse(jsonValue) : fallback;
    } catch {
        return fallback;
    }
}

function loadAuth() {
    return safeParse(localStorage.getItem(AUTH_STORAGE_KEY), {
        accessToken: null,
        refreshToken: null,
    });
}

function loadCurrentUser() {
    return safeParse(localStorage.getItem(CURRENT_USER_STORAGE_KEY), null);
}

function makeInitials(name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'NU';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function normalizeRole(role) {
    if (!role) return 'user';
    const cleaned = String(role).replace(/^ROLE_/i, '').toLowerCase();
    return cleaned === 'admin' ? 'admin' : 'user';
}

function decorateUser(user) {
    if (!user) return null;
    const name = user.name || 'Unknown User';
    const id = user.id;
    const numeric = Number(id);
    const colorIndex = Number.isFinite(numeric)
        ? Math.abs(numeric) % AVATAR_COLORS.length
        : name.length % AVATAR_COLORS.length;

    return {
        ...user,
        id,
        role: normalizeRole(user.role),
        initials: makeInitials(name),
        color: AVATAR_COLORS[colorIndex],
    };
}

export function AuthProvider({ children }) {
    const [users, setUsers] = useState([]);
    const [auth, setAuth] = useState(loadAuth);
    const [currentUser, setCurrentUser] = useState(() => decorateUser(loadCurrentUser()));

    function persistAuth(nextAuth) {
        setAuth(nextAuth);
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextAuth));
    }

    function persistCurrentUser(user) {
        const decorated = decorateUser(user);
        setCurrentUser(decorated);
        if (user) {
            localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(decorated));
        } else {
            localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
        }
    }

    function clearSession() {
        persistAuth({ accessToken: null, refreshToken: null });
        setUsers([]);
        persistCurrentUser(null);
    }

    async function refreshAccessToken() {
        if (!auth.refreshToken) return null;

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/auth/refresh?refreshToken=${encodeURIComponent(auth.refreshToken)}`,
                { method: 'POST' }
            );

            if (!response.ok) {
                clearSession();
                return null;
            }

            const contentType = response.headers.get('content-type') || '';
            let nextAccessToken;

            if (contentType.includes('application/json')) {
                const parsed = await response.json();
                nextAccessToken =
                    parsed.accessToken || parsed.token || parsed.jwt || (typeof parsed === 'string' ? parsed : null);
            } else {
                nextAccessToken = await response.text();
            }

            const token = String(nextAccessToken || '').replace(/^"|"$/g, '').trim();
            if (!token) {
                clearSession();
                return null;
            }

            const nextAuth = {
                accessToken: token,
                refreshToken: auth.refreshToken,
            };
            persistAuth(nextAuth);
            return token;
        } catch {
            clearSession();
            return null;
        }
    }

    async function request(path, options = {}, tokenOverride, allowRefresh = true) {
        const token = tokenOverride ?? auth.accessToken;
        const isFormData = options.body instanceof FormData;
        const headers = {
            ...(options.headers || {}),
        };
        if (!isFormData && !headers['Content-Type']) {
            headers['Content-Type'] = 'application/json';
        }
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(`${API_BASE_URL}${path}`, {
            ...options,
            headers,
        });

        if (response.status === 401 && allowRefresh && auth.refreshToken) {
            const nextAccessToken = await refreshAccessToken();
            if (nextAccessToken) {
                return request(path, options, nextAccessToken, false);
            }
        }

        if (!response.ok) {
            let errorText = 'Request failed';
            try {
                const parsed = await response.json();
                errorText = parsed.message || parsed.error || errorText;
            } catch {
                try {
                    const text = await response.text();
                    if (text) errorText = text;
                } catch {
                    // Ignore parse failures and keep fallback message.
                }
            }

            if (response.status === 500 && path === '/api/auth/login') {
                errorText = 'Login failed on server. Verify account exists and credentials are correct.';
            }

            if (path.startsWith('/api/notifications/')) {
                errorText = `Notification request failed (${response.status}). Check backend mail/SMTP configuration and server logs.`;
            }

            if (path.startsWith('/api/certifications/')) {
                errorText = `Certification request failed (${response.status}). ${errorText}`;
            }

            const error = new Error(errorText);
            error.status = response.status;
            throw error;
        }

        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
            return response.json();
        }
        return response.text();
    }

    async function fetchUsers(tokenOverride) {
        try {
            const result = await request('/api/users', { method: 'GET' }, tokenOverride);
            const normalized = Array.isArray(result) ? result.map(decorateUser) : [];
            setUsers(normalized);
            return { success: true, users: normalized };
        } catch (error) {
            return { success: false, error: error.message || 'Unable to load users' };
        }
    }

    async function login(email, password) {
        const normalizedEmail = email.trim().toLowerCase();

        try {
            const result = await request('/api/auth/login', {
                method: 'POST',
                body: JSON.stringify({
                    email: normalizedEmail,
                    password,
                }),
            });

            const loggedInUser = decorateUser({
                id: result.userId,
                name: result.name,
                email: result.email,
                role: result.role,
            });

            persistAuth({
                accessToken: result.accessToken,
                refreshToken: result.refreshToken,
            });
            persistCurrentUser(loggedInUser);

            if (loggedInUser.role === 'admin') {
                await fetchUsers(result.accessToken);
            } else {
                setUsers([]);
            }

            return { success: true, user: loggedInUser };
        } catch (error) {
            return { success: false, error: error.message || 'Invalid email or password' };
        }
    }

    async function signup({ name, email, password }) {
        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanName) {
            return { success: false, error: 'Full name is required' };
        }

        if (users.some(u => u.email.toLowerCase() === cleanEmail)) {
            return { success: false, error: 'Email is already registered' };
        }

        if (!STRONG_PASSWORD_REGEX.test(password)) {
            return {
                success: false,
                error: 'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol',
            };
        }

        try {
            await request('/api/auth/register', {
                method: 'POST',
                body: JSON.stringify({
                    name: cleanName,
                    email: cleanEmail,
                    password,
                }),
            });

            return await login(cleanEmail, password);
        } catch (error) {
            return { success: false, error: error.message || 'Unable to create account' };
        }
    }

    async function deleteUser(userId) {
        try {
            await request(`/api/users/${userId}`, { method: 'DELETE' });
            setUsers(prev => prev.filter(user => user.id !== userId));
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message || 'Unable to delete user' };
        }
    }

    async function sendBulkEmail({ userIds, title, message }) {
        if (!currentUser?.id) {
            return { success: false, error: 'Admin session not found' };
        }

        try {
            const result = await request('/api/notifications/bulk', {
                method: 'POST',
                body: JSON.stringify({
                    userIds,
                    title,
                    message,
                    channel: 'EMAIL',
                    senderId: currentUser.id,
                }),
            });

            return { success: true, result };
        } catch (error) {
            return {
                success: false,
                error:
                    error.message || 'Unable to send email notifications. Check backend SMTP setup.',
            };
        }
    }

    function logout() {
        if (auth.refreshToken) {
            fetch(`${API_BASE_URL}/api/auth/logout?refreshToken=${encodeURIComponent(auth.refreshToken)}`, {
                method: 'DELETE',
            }).catch(() => {
                // Ignore server-side logout errors and clear client state.
            });
        }

        clearSession();
    }

    function getUserById(userId) {
        const targetId = String(userId);
        if (currentUser?.id != null && String(currentUser.id) === targetId) return currentUser;
        return users.find(u => String(u.id) === targetId);
    }

    useEffect(() => {
        if (currentUser?.role === 'admin' && auth.accessToken) {
            fetchUsers();
        }
    }, [currentUser?.role, auth.accessToken]);

    const value = useMemo(
        () => ({
            users,
            currentUser,
            login,
            signup,
            logout,
            apiRequest: request,
            fetchUsers,
            deleteUser,
            sendBulkEmail,
            getUserById,
        }),
        [users, currentUser]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    return useContext(AuthContext);
}
