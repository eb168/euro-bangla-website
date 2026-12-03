"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { api, fmtDate, initials } from "@/components/admin/api";
import { Badge, ConfirmDelete, Empty, Loading } from "@/components/admin/ui";
import CustomerFormModal from "@/components/admin/CustomerFormModal";
import { CUSTOMER_STATUSES, Customer, fullName } from "@/lib/admin/options";

export default function CustomersPage() {
  const router = useRouter();
  const [list, setList] = useState<Customer[] | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Customer | "new" | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (status) p.set("status", status);
    api<{ customers: Customer[] }>(`/api/admin/customers?${p}`)
      .then((r) => setList(r.customers))
      .catch((e) => toast.error(e.message));
  }, [q, status]);

  const firstLoad = useRef(true);
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      load();
      return;
    }
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api(`/api/admin/customers/${deleting._id}`, { method: "DELETE" });
      toast.success("Contact deleted");
      setDeleting(null);
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="ea-page-head">
        <div>
          <h1>Customers</h1>
          <p>Your contacts. Open one to see and create their invoices.</p>
        </div>
        <button className="ea-btn ea-btn-primary" onClick={() => setEditing("new")}>
          <i className="fas fa-plus" /> New Contact
        </button>
      </div>

      <div className="ea-card">
        <div className="ea-toolbar">
          <div className="ea-search">
            <i className="fas fa-search" />
            <input className="ea-input" placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="ea-input" style={{ width: 160 }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {CUSTOMER_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        {!list ? <Loading /> : list.length === 0 ? (
          <Empty icon="fas fa-address-book" text={q || status ? "No contacts match your search." : "No contacts yet."}>
            {!q && !status && <button className="ea-btn ea-btn-primary" onClick={() => setEditing("new")}>Add your first contact</button>}
          </Empty>
        ) : (
          <div className="ea-table-wrap">
            <table className="ea-table">
              <thead>
                <tr><th>Name</th><th>Mobile</th><th>Status</th><th className="num">Invoices</th><th>Added</th><th /></tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c._id} style={{ cursor: "pointer" }} onClick={() => router.push(`/admin/customers/${c._id}`)}>
                    <td>
                      <div className="ea-person">
                        <span className="ea-avatar">{initials(`${c.firstName} ${c.lastName}`)}</span>
                        <div>
                          <b>{fullName(c)}</b>
                          <span className="ea-muted">{c.email || "—"}</span>
                        </div>
                      </div>
                    </td>
                    <td>{c.mobile || <span className="ea-muted">—</span>}</td>
                    <td><Badge value={c.status} /></td>
                    <td className="num">{c.invoiceCount ?? 0}</td>
                    <td className="ea-muted">{fmtDate(c.createdAt)}</td>
                    <td className="actions" onClick={(e) => e.stopPropagation()}>
                      <Link className="ea-icon-btn" title="Create invoice" href={`/admin/invoices/new?customerId=${c._id}`}>
                        <i className="fas fa-file-medical" />
                      </Link>
                      <button className="ea-icon-btn" title="Edit" onClick={() => setEditing(c)}><i className="fas fa-pen" /></button>
                      <button className="ea-icon-btn danger" title="Delete" onClick={() => setDeleting(c)}><i className="fas fa-trash" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <CustomerFormModal
          customer={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(c) => {
            const wasNew = editing === "new";
            setEditing(null);
            if (wasNew) router.push(`/admin/customers/${c._id}`);
            else load();
          }}
        />
      )}
      {deleting && (
        <ConfirmDelete
          title="Delete contact"
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={remove}
          message={
            <p>
              Delete <b>{fullName(deleting)}</b>?
              {!!deleting.invoiceCount && <> Their <b>{deleting.invoiceCount} invoice(s)</b> will be deleted too.</>} This cannot be undone.
            </p>
          }
        />
      )}
    </>
  );
}
