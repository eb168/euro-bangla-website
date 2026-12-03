"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { api, fmtDate, initials } from "@/components/admin/api";
import { useMe } from "@/components/admin/AdminShell";
import { ConfirmDelete, Empty, Loading, Modal } from "@/components/admin/ui";
import type { TeamMember } from "@/lib/admin/options";

type Draft = { name: string; email: string; password: string; active: boolean };
const blank: Draft = { name: "", email: "", password: "", active: true };

export default function TeamPage() {
  const me = useMe();
  const [team, setTeam] = useState<TeamMember[] | null>(null);
  const [editing, setEditing] = useState<TeamMember | "new" | null>(null);
  const [form, setForm] = useState<Draft>(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<TeamMember | null>(null);

  const load = useCallback(() => {
    api<{ team: TeamMember[] }>("/api/admin/team").then((r) => setTeam(r.team)).catch((e) => toast.error(e.message));
  }, []);
  useEffect(load, [load]);

  if (!me) return <Loading />;
  if (me.role !== "superadmin") return <Empty icon="fas fa-lock" text="Only the super admin can manage the team." />;

  const openForm = (m: TeamMember | "new") => {
    setEditing(m);
    setError("");
    setForm(m === "new" ? blank : { name: m.name, email: m.email, password: "", active: m.active });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (editing === "new") {
        await api("/api/admin/team", { method: "POST", body: form });
        toast.success("Admin added");
      } else if (editing) {
        const body: Partial<Draft> = { name: form.name, email: form.email, active: form.active };
        if (form.password) body.password = form.password;
        await api(`/api/admin/team/${editing._id}`, { method: "PATCH", body });
        toast.success("Admin updated");
      }
      setEditing(null);
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api(`/api/admin/team/${deleting._id}`, { method: "DELETE" });
      toast.success("Admin removed");
      setDeleting(null);
      load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const isSuper = editing !== "new" && editing?.role === "superadmin";

  return (
    <>
      <div className="ea-page-head">
        <div>
          <h1>Manage Team</h1>
          <p>Add the admins who can manage customers and invoices.</p>
        </div>
        <button className="ea-btn ea-btn-primary" onClick={() => openForm("new")}>
          <i className="fas fa-user-plus" /> Add admin
        </button>
      </div>

      <div className="ea-card">
        {!team ? <Loading /> : team.length === 0 ? (
          <Empty icon="fas fa-users" text="No team members yet." />
        ) : (
          <div className="ea-table-wrap">
            <table className="ea-table">
              <thead>
                <tr><th>Name</th><th>Role</th><th>Status</th><th>Added</th><th /></tr>
              </thead>
              <tbody>
                {team.map((m) => (
                  <tr key={m._id}>
                    <td>
                      <div className="ea-person">
                        <span className="ea-avatar">{initials(m.name)}</span>
                        <div><b>{m.name}</b><span className="ea-muted">{m.email}</span></div>
                      </div>
                    </td>
                    <td>
                      <span className={`ea-badge ${m.role === "superadmin" ? "ea-b-blue" : "ea-b-grey"}`}>
                        {m.role === "superadmin" ? "Super admin" : "Admin"}
                      </span>
                    </td>
                    <td>
                      <span className={`ea-badge ${m.active ? "ea-b-green" : "ea-b-red"}`}>{m.active ? "Active" : "Disabled"}</span>
                    </td>
                    <td className="ea-muted">{fmtDate(m.createdAt)}</td>
                    <td className="actions">
                      <button className="ea-icon-btn" title="Edit" onClick={() => openForm(m)}><i className="fas fa-pen" /></button>
                      {m.role !== "superadmin" && (
                        <button className="ea-icon-btn danger" title="Delete" onClick={() => setDeleting(m)}><i className="fas fa-trash" /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <Modal title={editing === "new" ? "Add admin" : "Edit admin"} onClose={() => setEditing(null)}>
          <form onSubmit={save}>
            <div className="ea-modal-body">
              {error && <div className="ea-alert ea-alert-error">{error}</div>}
              <div className="ea-field">
                <label>Full name</label>
                <input className="ea-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Rahim Uddin" />
              </div>
              <div className="ea-field">
                <label>Email (used to log in)</label>
                <input className="ea-input" type="email" required readOnly={isSuper} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="e.g. rahim@eurobanglatravels.com" />
              </div>
              {isSuper ? (
                <p className="ea-muted" style={{ fontSize: 13 }}>
                  <i className="fas fa-lock" /> The super admin&apos;s email and password are set in the <code>.env</code> file
                  (SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD). Change them there and restart the server.
                </p>
              ) : <div className="ea-field">
                <label>{editing === "new" ? "Password" : "New password (leave empty to keep current)"}</label>
                <input className="ea-input" type="password" autoComplete="new-password" minLength={10} required={editing === "new"}
                  value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 10 characters, letters + numbers" />
              </div>}
              {!isSuper && (
                <label className="ea-check">
                  <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                  Account active (can log in)
                </label>
              )}
            </div>
            <div className="ea-modal-foot">
              <button type="button" className="ea-btn" onClick={() => setEditing(null)}>Cancel</button>
              <button className="ea-btn ea-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <ConfirmDelete
          title="Delete admin"
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={remove}
          message={<p>Remove <b>{deleting.name}</b> ({deleting.email})? They will no longer be able to log in.</p>}
        />
      )}
    </>
  );
}
