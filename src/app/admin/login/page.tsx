"use client";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/components/admin/api";

function LoginForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/auth/login", { method: "POST", body: { email, password } });
      const next = params.get("next");
      // Full navigation so middleware sees the new cookie.
      window.location.href = next && next.startsWith("/admin") ? next : "/admin";
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="ea-login-card" onSubmit={submit}>
      <img src="/assets/img/logo/euro-bangla-logo.png" alt="Euro Bangla Travels" />
      <h1>Admin sign in</h1>
      <p className="sub">Euro Bangla Travels back office</p>
      {error && <div className="ea-alert ea-alert-error">{error}</div>}
      <div className="ea-field">
        <label htmlFor="email">Email</label>
        <input id="email" className="ea-input" type="email" autoComplete="username" required
          value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@eurobanglatravels.com" />
      </div>
      <div className="ea-field">
        <label htmlFor="password">Password</label>
        <input id="password" className="ea-input" type="password" autoComplete="current-password" required
          value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
      </div>
      <button className="ea-btn ea-btn-primary" disabled={busy}>
        {busy ? <><i className="fas fa-circle-notch fa-spin" /> Signing in…</> : "Sign in"}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="ea-login">
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
