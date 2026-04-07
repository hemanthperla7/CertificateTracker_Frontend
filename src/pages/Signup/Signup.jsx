import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../Login/Login.css';
import './Signup.css';

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;

function getPasswordChecks(password) {
    return {
        length: password.length >= 8,
        lowercase: /[a-z]/.test(password),
        uppercase: /[A-Z]/.test(password),
        number: /\d/.test(password),
        symbol: /[^A-Za-z\d]/.test(password),
    };
}

function getPasswordStrength(password) {
    if (!password) {
        return { score: 0, label: 'Enter a password', tone: 'none' };
    }

    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[a-z]/.test(password)) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[^A-Za-z\d]/.test(password)) score += 1;

    if (score <= 2) {
        return { score, label: 'Weak password', tone: 'weak' };
    }
    if (score <= 4) {
        return { score, label: 'Medium password', tone: 'medium' };
    }
    return { score, label: 'Strong password', tone: 'strong' };
}

export default function Signup() {
    const navigate = useNavigate();
    const { signup } = useAuth();

    const [form, setForm] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
    });
    const [showPass, setShowPass] = useState(false);
    const [showConfirmPass, setShowConfirmPass] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const checks = getPasswordChecks(form.password);
    const strength = getPasswordStrength(form.password);
    const isPasswordValid = STRONG_PASSWORD_REGEX.test(form.password);
    const isConfirmValid = form.confirmPassword.length > 0 && form.password === form.confirmPassword;
    const canSubmit =
        Boolean(form.name.trim()) &&
        Boolean(form.email.trim()) &&
        isPasswordValid &&
        isConfirmValid &&
        !success;

    function handleChange(e) {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (!STRONG_PASSWORD_REGEX.test(form.password)) {
            setError('Use at least 8 characters with uppercase, lowercase, number, and symbol');
            return;
        }

        if (form.password !== form.confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        const result = await signup({
            name: form.name,
            email: form.email,
            password: form.password,
        });

        if (result.success) {
            setSuccess('Account created successfully. Redirecting to your dashboard...');
            setTimeout(() => navigate('/user'), 900);
        } else {
            setError(result.error);
        }
    }

    return (
        <div className="login-page">
            <div className="login-left">
                <div className="login-brand">
                    <div className="brand-icon-lg">🏆</div>
                    <span className="login-brand-name">Certification Tracker</span>
                </div>

                <div className="login-hero">
                    <h1>Create your account.<br /><span className="login-hero-accent">Start tracking certifications today.</span></h1>
                    <p className="login-hero-sub">
                        Register a personal account to monitor certificate validity, track renewal dates, and keep all credentials organized in one place.
                    </p>
                </div>

                <div className="login-features">
                    <div className="login-feature-card">
                        <span className="feature-icon">🚀</span>
                        <div>
                            <div className="feature-title">Fast Setup</div>
                            <div className="feature-desc">Get started in under a minute with your own dashboard</div>
                        </div>
                    </div>
                    <div className="login-feature-card">
                        <span className="feature-icon">🔔</span>
                        <div>
                            <div className="feature-title">Expiry Awareness</div>
                            <div className="feature-desc">Know what is expiring soon and what needs renewal</div>
                        </div>
                    </div>
                    <div className="login-feature-card">
                        <span className="feature-icon">🛡️</span>
                        <div>
                            <div className="feature-title">Your Data, Your Account</div>
                            <div className="feature-desc">Manage your certifications with a dedicated user profile</div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="login-right">
                <div className="login-form-container">
                    <div className="login-form-header">
                        <h2>Create account</h2>
                        <p>Sign up as a new user</p>
                        <p className="signup-brand-note">New accounts are created with user access.</p>
                    </div>

                    <form onSubmit={handleSubmit} className="login-form">
                        <div className="name-grid">
                            <div className="form-group">
                                <label>Full Name</label>
                                <div className="input-wrapper">
                                    <span className="input-icon">👤</span>
                                    <input
                                        type="text"
                                        name="name"
                                        className="form-control"
                                        placeholder="Jane Doe"
                                        value={form.name}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Email Address</label>
                            <div className="input-wrapper">
                                <span className="input-icon">✉️</span>
                                <input
                                    type="email"
                                    name="email"
                                    className="form-control"
                                    placeholder="you@example.com"
                                    value={form.email}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Password</label>
                            <div className="input-wrapper">
                                <span className="input-icon">🔒</span>
                                <input
                                    type={showPass ? 'text' : 'password'}
                                    name="password"
                                    className="form-control"
                                    placeholder="Create a password"
                                    value={form.password}
                                    onChange={handleChange}
                                    required
                                />
                                <button
                                    type="button"
                                    className="pass-toggle"
                                    onClick={() => setShowPass(v => !v)}
                                >
                                    {showPass ? '🙈' : '👁'}
                                </button>
                            </div>
                            <div className="password-strength-wrap" aria-live="polite">
                                <div className="password-strength-track">
                                    <div
                                        className={`password-strength-fill ${strength.tone}`}
                                        style={{ width: `${(strength.score / 5) * 100}%` }}
                                    />
                                </div>
                                <span className={`password-strength-label ${strength.tone}`}>{strength.label}</span>
                            </div>
                            <p className="password-hint">Min 8 chars, include uppercase, lowercase, number, and symbol.</p>
                            <ul className="password-checklist" aria-live="polite">
                                <li className={checks.length ? 'ok' : ''}>{checks.length ? '✅' : '⬜'} At least 8 characters</li>
                                <li className={checks.uppercase ? 'ok' : ''}>{checks.uppercase ? '✅' : '⬜'} One uppercase letter</li>
                                <li className={checks.lowercase ? 'ok' : ''}>{checks.lowercase ? '✅' : '⬜'} One lowercase letter</li>
                                <li className={checks.number ? 'ok' : ''}>{checks.number ? '✅' : '⬜'} One number</li>
                                <li className={checks.symbol ? 'ok' : ''}>{checks.symbol ? '✅' : '⬜'} One symbol</li>
                            </ul>
                        </div>

                        <div className="form-group">
                            <label>Confirm Password</label>
                            <div className="input-wrapper">
                                <span className="input-icon">🔐</span>
                                <input
                                    type={showConfirmPass ? 'text' : 'password'}
                                    name="confirmPassword"
                                    className="form-control"
                                    placeholder="Re-enter password"
                                    value={form.confirmPassword}
                                    onChange={handleChange}
                                    required
                                />
                                <button
                                    type="button"
                                    className="pass-toggle"
                                    onClick={() => setShowConfirmPass(v => !v)}
                                >
                                    {showConfirmPass ? '🙈' : '👁'}
                                </button>
                            </div>
                            {form.confirmPassword.length > 0 && (
                                <p className={`confirm-status ${isConfirmValid ? 'ok' : 'bad'}`}>
                                    {isConfirmValid ? '✅ Passwords match' : '❌ Passwords do not match'}
                                </p>
                            )}
                        </div>

                        {error && <div className="login-error">{error}</div>}
                        {success && <div className="signup-success">{success}</div>}

                        <button type="submit" className="btn btn-primary login-submit" disabled={!canSubmit}>
                            {success ? 'Account Created' : 'Create Account'}
                        </button>

                        <p className="auth-switch-text">
                            Already have an account? <Link to="/login">Sign in</Link>
                        </p>
                    </form>
                </div>
            </div>
        </div>
    );
}
