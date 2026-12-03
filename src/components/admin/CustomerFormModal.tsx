"use client";
import { FormEvent, useState } from "react";
import { toast } from "react-toastify";
import { api } from "./api";
import { Modal } from "./ui";
import { CUSTOMER_STATUSES, Customer, PREFIXES } from "@/lib/admin/options";

type Props = { customer?: Customer | null; onClose: () => void; onSaved: (c: Customer) => void };

export default function CustomerFormModal({ customer, onClose, onSaved }: Props) {
  const [f, setF] = useState({
    status: customer?.status || "",
    prefix: customer?.prefix || "",
    firstName: customer?.firstName || "",
    lastName: customer?.lastName || "",
    mobile: customer?.mobile || "",
    email: customer?.email || "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = customer
        ? await api<{ customer: Customer }>(`/api/admin/customers/${customer._id}`, { method: "PATCH", body: f })
        : await api<{ customer: Customer }>("/api/admin/customers", { method: "POST", body: f });
      toast.success(customer ? "Contact updated" : "Contact created");
      onSaved(r.customer);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal title={customer ? "Edit Contact" : "New Contact"} onClose={onClose} width={560}>
      <form onSubmit={submit}>
        <div className="ea-modal-body">
          <h3 style={{ marginBottom: 14 }}>Contact Details</h3>
          {error && <div className="ea-alert ea-alert-error">{error}</div>}
          <div className="ea-grid-2">
            <div className="ea-field">
              <label>Status:</label>
              <select className="ea-input" value={f.status} onChange={set("status")}>
                <option value="">Select</option>
                {CUSTOMER_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="ea-field">
              <label>Prefix:</label>
              <select className="ea-input" value={f.prefix} onChange={set("prefix")}>
                <option value="">Select</option>
                {PREFIXES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="ea-field">
              <label>First Name:</label>
              <input className="ea-input" required value={f.firstName} onChange={set("firstName")} placeholder="e.g. John" />
            </div>
            <div className="ea-field">
              <label>Last Name:</label>
              <input className="ea-input" value={f.lastName} onChange={set("lastName")} placeholder="e.g. Doe" />
            </div>
          </div>
          <div className="ea-field">
            <label>Mobile Telephone:</label>
            <input className="ea-input" type="tel" value={f.mobile} onChange={set("mobile")} placeholder="e.g. 07980 123456" />
          </div>
          <div className="ea-field">
            <label>Email:</label>
            <input className="ea-input" type="email" value={f.email} onChange={set("email")} placeholder="e.g. john@gmail.com" />
          </div>
        </div>
        <div className="ea-modal-foot">
          <button type="button" className="ea-btn" onClick={onClose}>Cancel</button>
          <button className="ea-btn ea-btn-primary" disabled={busy}>{busy ? "Saving…" : customer ? "Save changes" : "Create contact"}</button>
        </div>
      </form>
    </Modal>
  );
}
