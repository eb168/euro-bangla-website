"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { api, fmtDate, initials } from "@/components/admin/api";
import { Badge, ConfirmDelete, Empty, Loading } from "@/components/admin/ui";
import CustomerFormModal from "@/components/admin/CustomerFormModal";
import InvoiceTable from "@/components/admin/InvoiceTable";
import { Customer, Invoice, fullName, money } from "@/lib/admin/options";

export default function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [data, setData] = useState<{ customer: Customer; invoices: Invoice[] } | null>(null);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ customer: Customer; invoices: Invoice[] }>(`/api/admin/customers/${id}`)
      .then(setData)
      .catch(() => setMissing(true));
  }, [id]);
  useEffect(load, [load]);

  if (missing) return <Empty icon="fas fa-user-slash" text="This contact does not exist."><Link className="ea-btn" href="/admin/customers">Back to customers</Link></Empty>;
  if (!data) return <Loading />;
  const { customer: c, invoices } = data;
  const total = invoices.filter((i) => i.status !== "Cancelled").reduce((s, i) => s + i.total, 0);

  const remove = async () => {
    setBusy(true);
    try {
      await api(`/api/admin/customers/${id}`, { method: "DELETE" });
      toast.success("Contact deleted");
      router.replace("/admin/customers");
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <div className="ea-crumb"><Link href="/admin/customers">Customers</Link> / {fullName(c)}</div>
      <div className="ea-page-head">
        <div className="ea-person">
          <span className="ea-avatar" style={{ width: 48, height: 48, fontSize: 16 }}>{initials(`${c.firstName} ${c.lastName}`)}</span>
          <div>
            <h1>{fullName(c)}</h1>
            <p style={{ marginTop: 2 }}><Badge value={c.status} /> <span className="ea-muted">· Added {fmtDate(c.createdAt)}</span></p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="ea-btn" onClick={() => setEditing(true)}><i className="fas fa-pen" /> Edit</button>
          <button className="ea-btn" style={{ color: "var(--ea-danger)" }} onClick={() => setDeleting(true)}><i className="fas fa-trash" /> Delete</button>
          <Link className="ea-btn ea-btn-primary" href={`/admin/invoices/new?customerId=${c._id}`}><i className="fas fa-file-medical" /> Create invoice</Link>
        </div>
      </div>

      <div className="ea-stats">
        <div className="ea-card ea-stat"><i className="fas fa-phone" /><div className="ea-stat-label">Mobile</div><div style={{ marginTop: 8, fontWeight: 600 }}>{c.mobile || "—"}</div></div>
        <div className="ea-card ea-stat"><i className="fas fa-envelope" /><div className="ea-stat-label">Email</div><div style={{ marginTop: 8, fontWeight: 600, wordBreak: "break-all" }}>{c.email || "—"}</div></div>
        <div className="ea-card ea-stat"><i className="fas fa-file-invoice" /><div className="ea-stat-label">Invoices</div><div className="ea-stat-value">{invoices.length}</div></div>
        <div className="ea-card ea-stat"><i className="fas fa-euro-sign" /><div className="ea-stat-label">Total billed</div><div className="ea-stat-value">{money(total)}</div></div>
      </div>

      <div className="ea-card">
        <div className="ea-card-head"><h2>Invoices</h2></div>
        {invoices.length === 0 ? (
          <Empty icon="fas fa-file-invoice" text="No invoices for this contact yet.">
            <Link className="ea-btn ea-btn-primary" href={`/admin/invoices/new?customerId=${c._id}`}>Create invoice</Link>
          </Empty>
        ) : (
          <InvoiceTable invoices={invoices} />
        )}
      </div>

      {editing && <CustomerFormModal customer={c} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
      {deleting && (
        <ConfirmDelete
          title="Delete contact"
          busy={busy}
          onCancel={() => setDeleting(false)}
          onConfirm={remove}
          message={<p>Delete <b>{fullName(c)}</b>?{invoices.length > 0 && <> Their <b>{invoices.length} invoice(s)</b> will be deleted too.</>} This cannot be undone.</p>}
        />
      )}
    </>
  );
}
