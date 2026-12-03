"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { api } from "@/components/admin/api";
import { Empty, Loading } from "@/components/admin/ui";
import InvoiceTable from "@/components/admin/InvoiceTable";
import { INVOICE_STATUSES, Invoice } from "@/lib/admin/options";

export default function InvoicesPage() {
  const [list, setList] = useState<Invoice[] | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    setList(null);
    api<{ invoices: Invoice[] }>(`/api/admin/invoices${status ? `?status=${encodeURIComponent(status)}` : ""}`)
      .then((r) => setList(r.invoices))
      .catch((e) => toast.error(e.message));
  }, [status]);

  return (
    <>
      <div className="ea-page-head">
        <div>
          <h1>Invoices</h1>
          <p>All invoices across customers.</p>
        </div>
        <Link className="ea-btn ea-btn-primary" href="/admin/invoices/new"><i className="fas fa-plus" /> New invoice</Link>
      </div>
      <div className="ea-card">
        <div className="ea-toolbar">
          <select className="ea-input" style={{ width: 180 }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {INVOICE_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        {!list ? <Loading /> : list.length === 0 ? (
          <Empty icon="fas fa-file-invoice" text="No invoices yet. Open a customer to create one." />
        ) : (
          <InvoiceTable invoices={list} showCustomer />
        )}
      </div>
    </>
  );
}
