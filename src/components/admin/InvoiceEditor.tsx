"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { api } from "./api";
import { ConfirmDelete } from "./ui";
import { COMPANY } from "@/data/company";
import {
  CUSTOMISE,
  Customer,
  DUE_DATES,
  INVOICE_STATUSES,
  Invoice,
  InvoiceItem,
  PASSENGER_TYPES,
  PAYMENT_METHODS,
  SERVICE_TYPES,
  TeamMember,
  fullName,
  invoiceNo,
  money,
} from "@/lib/admin/options";

type Props = { invoice?: Invoice; customer?: Customer | null };
type ItemDraft = { description: string; quantity: string; price: string };

const today = () => new Date().toISOString().slice(0, 10);
const n = (v: string | number) => parseFloat(String(v).replace(",", ".")) || 0;
const toDraft = (i: InvoiceItem): ItemDraft => ({ description: i.description, quantity: String(i.quantity), price: String(i.price) });
const blankItem = (): ItemDraft => ({ description: "", quantity: "1", price: "" });
const moneyStr = (v?: number) => (v ? String(v) : "");

export default function InvoiceEditor({ invoice, customer: initialCustomer }: Props) {
  const router = useRouter();
  const isNew = !invoice;
  const [customer, setCustomer] = useState<Customer | null>(initialCustomer || null);
  const [f, setF] = useState({
    status: invoice?.status || "Draft",
    invoiceDate: invoice ? String(invoice.invoiceDate).slice(0, 10) : today(),
    dueDate: invoice?.dueDate || "Due on receipt",
    pnr: invoice?.pnr || "",
    passengerType: invoice?.passengerType || "",
    paymentMethod: invoice?.paymentMethod || "",
    serviceType: invoice?.serviceType || "",
    esps: moneyStr(invoice?.esps),
    cb: moneyStr(invoice?.cb),
    voucher: moneyStr(invoice?.voucher),
    costPrice: moneyStr(invoice?.costPrice),
    source: invoice?.source || "",
    vendeur: invoice?.vendeur || "",
    customise: invoice?.customise || "Quantity",
    notes: invoice?.notes || "",
  });
  const [items, setItems] = useState<ItemDraft[]>(invoice?.items.length ? invoice.items.map(toDraft) : [blankItem()]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [showBiz, setShowBiz] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    api<{ team: TeamMember[] }>("/api/admin/team").then((r) => setTeam(r.team.filter((m) => m.active))).catch(() => {});
  }, []);

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    setF({ ...f, [k]: e.target.value });
    setDirty(true);
  };
  const setItem = (idx: number, k: keyof ItemDraft, v: string) => {
    setItems(items.map((it, i) => (i === idx ? { ...it, [k]: v } : it)));
    setDirty(true);
  };

  const amountOnly = f.customise === "Amount only";
  const lineAmount = (it: ItemDraft) => (amountOnly ? n(it.price) : n(it.quantity) * n(it.price));
  const subtotal = useMemo(() => items.reduce((s, it) => s + lineAmount(it), 0), [items, f.customise]); // eslint-disable-line react-hooks/exhaustive-deps
  const paid = n(f.esps) + n(f.cb) + n(f.voucher);
  const balance = subtotal - paid;
  const margin = subtotal - n(f.costPrice);
  const qtyLabel = f.customise === "Hours" ? "Hours" : "Quantity";
  const priceLabel = f.customise === "Hours" ? "Rate" : amountOnly ? "Amount" : "Price";

  const vendeurs = useMemo(() => {
    const names = team.map((m) => m.name);
    if (f.vendeur && !names.includes(f.vendeur)) names.push(f.vendeur);
    return names;
  }, [team, f.vendeur]);

  const save = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!customer) return toast.error("Assign the invoice to a customer first");
    setBusy(true);
    const body = {
      ...f,
      customerId: customer._id,
      items: items.map((it) => ({ description: it.description, quantity: amountOnly ? 1 : n(it.quantity), price: n(it.price) })),
    };
    try {
      if (isNew) {
        const r = await api<{ invoice: Invoice }>("/api/admin/invoices", { method: "POST", body });
        toast.success(`Invoice ${invoiceNo(r.invoice.number)} created`);
        router.replace(`/admin/invoices/${r.invoice._id}`);
      } else {
        await api(`/api/admin/invoices/${invoice._id}`, { method: "PATCH", body });
        toast.success("Invoice saved");
        setDirty(false);
        setBusy(false);
      }
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!invoice) return;
    setBusy(true);
    try {
      await api(`/api/admin/invoices/${invoice._id}`, { method: "DELETE" });
      toast.success("Invoice deleted");
      router.replace(`/admin/customers/${invoice.customerId}`);
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  };

  // The PDF is generated on the server from the saved invoice, so unsaved edits must be saved first.
  const openPdf = (download: boolean) => {
    if (!invoice) return;
    if (dirty) return toast.warn("Save your changes first — the PDF uses the saved invoice.");
    const url = `/api/admin/invoices/${invoice._id}/pdf${download ? "?download=1" : ""}`;
    if (download) window.location.href = url;
    else window.open(url, "_blank", "noopener");
  };

  const backHref = customer ? `/admin/customers/${customer._id}` : "/admin/invoices";

  return (
    <form onSubmit={save}>
      <div className="ea-crumb ea-no-print">
        <Link href="/admin/customers">Customers</Link>
        {customer && <> / <Link href={backHref}>{fullName(customer)}</Link></>} / {isNew ? "New invoice" : invoiceNo(invoice.number)}
      </div>
      <div className="ea-page-head ea-no-print">
        <h1>{isNew ? "New Invoice" : `Invoice ${invoiceNo(invoice.number)}`}</h1>
        {!isNew && (
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="ea-btn" onClick={() => openPdf(false)}><i className="fas fa-file-pdf" /> View PDF</button>
            <button type="button" className="ea-btn" onClick={() => openPdf(true)}><i className="fas fa-download" /> Download</button>
            <button type="button" className="ea-btn" style={{ color: "var(--ea-danger)" }} onClick={() => setDeleting(true)}><i className="fas fa-trash" /> Delete</button>
          </div>
        )}
      </div>

      <div className="ea-card ea-invoice">
        <div className={`ea-ribbon ${f.status.split(" ")[0]}`}>{f.status}</div>

        <div className="ea-inv-top">
          <div className="ea-inv-logo">
            <img src="/assets/img/logo/euro-bangla-logo.png" alt="Euro Bangla Travels" />
            <div className="ea-addr ea-print-only">
              <b>{COMPANY.name}</b><br />
              {COMPANY.addressLine1}<br />{COMPANY.addressLine2}<br />
              {COMPANY.phone} · {COMPANY.email}
            </div>
          </div>

          <div>
            <div className="ea-meta-row">
              <label>Status:</label>
              <select className="ea-input" value={f.status} onChange={set("status")}>
                {INVOICE_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="ea-meta-row">
              <label>Invoice date:</label>
              <input className="ea-input" type="date" required value={f.invoiceDate} onChange={set("invoiceDate")} />
            </div>
            <div className="ea-meta-row">
              <label>Invoice No:</label>
              <span className="ea-inv-no">N# {isNew ? <span className="ea-muted" style={{ fontSize: 14 }}>assigned on save</span> : invoiceNo(invoice.number)}</span>
            </div>
            <div className="ea-meta-row">
              <label>Due date:</label>
              <select className="ea-input" value={f.dueDate} onChange={set("dueDate")}>
                {DUE_DATES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="ea-meta-row">
              <label>PNR:</label>
              <input className="ea-input" value={f.pnr} onChange={set("pnr")} style={{ textTransform: "uppercase" }} />
            </div>
            <div className="ea-meta-row">
              <label>Passenger Type:</label>
              <select className="ea-input" value={f.passengerType} onChange={set("passengerType")}>
                <option value="">Select</option>
                {PASSENGER_TYPES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="ea-meta-row">
              <label>Payment Method:</label>
              <select className="ea-input" value={f.paymentMethod} onChange={set("paymentMethod")}>
                <option value="">Select</option>
                {PAYMENT_METHODS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="ea-meta-row">
              <label>Service Type:</label>
              <select className="ea-input" value={f.serviceType} onChange={set("serviceType")}>
                <option value="">Select</option>
                {SERVICE_TYPES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            {(["esps", "cb", "voucher"] as const).map((k) => (
              <div className="ea-meta-row" key={k}>
                <label>{k === "esps" ? "ESPS" : k === "cb" ? "CB" : "Voucher"}:</label>
                <div className="ea-money">
                  <input className="ea-input" inputMode="decimal" value={f[k]} onChange={set(k)} placeholder="0.00" />
                </div>
              </div>
            ))}
            <div className="ea-meta-row ea-internal">
              <label>COST PRICE:</label>
              <div className="ea-money">
                <input className="ea-input" inputMode="decimal" value={f.costPrice} onChange={set("costPrice")} placeholder="0.00" />
              </div>
            </div>
            <div className="ea-meta-row ea-internal">
              <label>SOURCE:</label>
              <input className="ea-input" value={f.source} onChange={set("source")} placeholder="e.g. Amadeus, Website, Walk-in" />
            </div>
            <div className="ea-meta-row ea-internal">
              <label>VENDEUR:</label>
              <select className="ea-input" value={f.vendeur} onChange={set("vendeur")}>
                <option value="">Select</option>
                {vendeurs.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="ea-bill-to">
          <div className="ea-no-print">
            <button type="button" className="ea-btn ea-btn-sm" onClick={() => setShowBiz(!showBiz)}>
              <i className={`fas fa-chevron-${showBiz ? "down" : "right"}`} /> Your business information
            </button>
            {showBiz && (
              <p style={{ marginTop: 10, color: "var(--ea-ink-2)", lineHeight: 1.6 }}>
                <b>{COMPANY.name}</b><br />{COMPANY.address}<br />{COMPANY.phone}<br />{COMPANY.email}
              </p>
            )}
          </div>
          <div>
            <h3><i className="fas fa-link" /> Invoice to</h3>
            {customer ? (
              <>
                <div className="who">{fullName(customer)}</div>
                <div className="ea-muted">{[customer.email, customer.mobile].filter(Boolean).join(" · ")}</div>
                {isNew && !initialCustomer && (
                  <button type="button" className="ea-btn ea-btn-sm ea-no-print" style={{ marginTop: 8 }} onClick={() => setCustomer(null)}>Change</button>
                )}
              </>
            ) : (
              <CustomerPicker onPick={setCustomer} />
            )}
          </div>
        </div>

        <div className="ea-customise">
          <span className="ea-label">Customise</span>
          <select className="ea-input" value={f.customise} onChange={set("customise")}>
            {CUSTOMISE.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <table className="ea-items">
          <thead>
            <tr>
              <th style={{ width: amountOnly ? "75%" : "48%" }}>Description</th>
              {!amountOnly && <th style={{ width: "14%" }}>{qtyLabel}</th>}
              <th style={{ width: "16%" }}>{priceLabel}</th>
              {!amountOnly && <th style={{ textAlign: "right" }}>Amount</th>}
              <th style={{ width: 40 }} className="ea-row-del" />
            </tr>
          </thead>
          <tbody>
            {items.map((it, idx) => (
              <tr key={idx}>
                <td><input className="ea-input" value={it.description} onChange={(e) => setItem(idx, "description", e.target.value)} placeholder="e.g. Paris CDG → Dhaka DAC, return" /></td>
                {!amountOnly && (
                  <td><input className="ea-input" inputMode="decimal" value={it.quantity} onChange={(e) => setItem(idx, "quantity", e.target.value)} /></td>
                )}
                <td><input className="ea-input" inputMode="decimal" value={it.price} onChange={(e) => setItem(idx, "price", e.target.value)} placeholder="0.00" /></td>
                {!amountOnly && <td className="amt">{money(lineAmount(it))}</td>}
                <td className="ea-row-del">
                  <button type="button" className="ea-icon-btn danger" title="Remove row" disabled={items.length === 1}
                    onClick={() => { setItems(items.filter((_, i) => i !== idx)); setDirty(true); }}>
                    <i className="fas fa-times" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="ea-btn ea-add-row" onClick={() => setItems([...items, blankItem()])}>
          <i className="fas fa-plus-circle" /> Add row
        </button>

        <div className="ea-totals">
          <div><span>Subtotal</span><span>{money(subtotal)}</span></div>
          <div className="grand"><span>Total</span><span>{money(subtotal)}</span></div>
          {paid > 0 && <div><span>Paid (ESPS + CB + Voucher)</span><span>− {money(paid)}</span></div>}
          {paid > 0 && <div className={balance > 0.004 ? "due" : ""}><span>Balance due</span><span>{money(balance)}</span></div>}
          {n(f.costPrice) > 0 && <div className="margin ea-internal"><span>Margin (internal)</span><span>{money(margin)}</span></div>}
        </div>

        <div className="ea-field" style={{ marginTop: 22 }}>
          <label className="ea-label">Notes</label>
          <textarea className="ea-input" value={f.notes} onChange={set("notes")} placeholder="Terms, baggage allowance, travel dates…" />
        </div>
      </div>

      <div className="ea-sticky-actions">
        <Link className="ea-btn" href={backHref}>Cancel</Link>
        <button className="ea-btn ea-btn-primary" disabled={busy || !customer}>
          {busy ? "Saving…" : isNew ? "Create invoice" : dirty ? "Save changes" : "Saved"}
        </button>
      </div>

      {deleting && invoice && (
        <ConfirmDelete
          title="Delete invoice"
          busy={busy}
          onCancel={() => setDeleting(false)}
          onConfirm={remove}
          message={<p>Delete invoice <b>{invoiceNo(invoice.number)}</b>? This cannot be undone.</p>}
        />
      )}
    </form>
  );
}

function CustomerPicker({ onPick }: { onPick: (c: Customer) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Customer[]>([]);
  useEffect(() => {
    if (!q.trim()) return setResults([]);
    const t = setTimeout(() => {
      api<{ customers: Customer[] }>(`/api/admin/customers?q=${encodeURIComponent(q.trim())}`)
        .then((r) => setResults(r.customers.slice(0, 8)))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div style={{ position: "relative" }}>
      <input className="ea-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Enter email address or name" />
      {results.length > 0 && (
        <div className="ea-card" style={{ position: "absolute", left: 0, right: 0, top: 44, zIndex: 10, padding: 4 }}>
          {results.map((c) => (
            <button type="button" key={c._id} className="ea-btn" style={{ width: "100%", justifyContent: "flex-start", border: 0 }} onClick={() => onPick(c)}>
              {fullName(c)} <span className="ea-muted" style={{ fontWeight: 400 }}>{c.email}</span>
            </button>
          ))}
        </div>
      )}
      <p className="ea-muted" style={{ fontSize: 12, marginTop: 6 }}>
        Not listed? <Link href="/admin/customers">Add the contact first</Link>.
      </p>
    </div>
  );
}
