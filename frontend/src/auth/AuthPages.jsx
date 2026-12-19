import { useState } from "react";
import { Eye, EyeOff, FolderKanban } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./useAuth";

const getMessage = (error, fallback) =>
  error.response?.data?.message ||
  (error.request
    ? "Unable to reach SprintBoard. Check your connection and try again."
    : fallback);

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-brand" to="/login" aria-label="SprintBoard home">
          <span className="brand-icon"><FolderKanban size={21} /></span>
          <span>SprintBoard</span>
        </Link>
        <div className="auth-heading">
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {children}
        <div className="auth-footer">{footer}</div>
      </section>
    </main>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(location.state?.notice || "");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      navigate(location.state?.from?.pathname || "/", { replace: true });
    } catch (requestError) {
      setError(getMessage(requestError, "Unable to sign in."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to pick up where your team left off."
      footer={<>New to SprintBoard? <Link to="/register">Create an account</Link></>}
    >
      <form className="auth-form" onSubmit={submit}>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <label htmlFor="login-email">Email address</label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
          placeholder="you@company.com"
        />
        <label htmlFor="login-password">Password</label>
        <div className="password-field">
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            placeholder="Enter your password"
          />
          <button
            type="button"
            className="password-toggle"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((visible) => !visible)}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate("/", { replace: true });
    } catch (requestError) {
      setError(getMessage(requestError, "Unable to create your account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up your SprintBoard workspace account."
      footer={<>Already have an account? <Link to="/login">Sign in</Link></>}
    >
      <form className="auth-form" onSubmit={submit}>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <label htmlFor="register-name">Full name</label>
        <input
          id="register-name"
          type="text"
          autoComplete="name"
          required
          maxLength={80}
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          placeholder="Your name"
        />
        <label htmlFor="register-email">Email address</label>
        <input
          id="register-email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
          placeholder="you@company.com"
        />
        <label htmlFor="register-password">Password</label>
        <div className="password-field">
          <input
            id="register-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            placeholder="At least 8 characters"
          />
          <button
            type="button"
            className="password-toggle"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((visible) => !visible)}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <p className="auth-hint">Use at least 8 characters. Passwords are securely hashed.</p>
        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>
    </AuthLayout>
  );
}

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      await updateProfile({ name: form.name.trim(), email: form.email.trim() });
      setMessage("Your profile has been updated.");
    } catch (requestError) {
      setError(getMessage(requestError, "Unable to update your profile."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="profile-page">
      <header className="profile-page-header">
        <Link className="auth-brand" to="/">
          <span className="brand-icon"><FolderKanban size={21} /></span>
          <span>SprintBoard</span>
        </Link>
        <Link className="profile-back-link" to="/">Back to dashboard</Link>
      </header>
      <section className="profile-card">
        <div className="profile-card-heading">
          <p className="eyebrow">ACCOUNT</p>
          <h1>My Profile</h1>
          <p>Update the name and email address associated with your account.</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-success" role="status">{message}</p>}
          <label htmlFor="profile-name">Full name</label>
          <input
            id="profile-name"
            autoComplete="name"
            maxLength={80}
            required
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <label htmlFor="profile-email">Email address</label>
          <input
            id="profile-email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
          <p className="auth-hint">
            Passwords are securely hashed and are not displayed in your profile.
          </p>
          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? "Saving..." : "Save changes"}
          </button>
        </form>
      </section>
    </main>
  );
}

export function SettingsPage() {
  return (
    <main className="profile-page">
      <header className="profile-page-header">
        <Link className="auth-brand" to="/">
          <span className="brand-icon"><FolderKanban size={21} /></span>
          <span>SprintBoard</span>
        </Link>
        <Link className="profile-back-link" to="/">Back to dashboard</Link>
      </header>
      <section className="profile-card">
        <div className="profile-card-heading">
          <p className="eyebrow">ACCOUNT</p>
          <h1>Account Settings</h1>
          <p>Your profile and security settings are managed from your account profile.</p>
        </div>
        <Link className="auth-submit settings-link" to="/profile">Manage profile</Link>
      </section>
    </main>
  );
}
