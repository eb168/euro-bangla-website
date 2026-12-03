"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/components/admin/api";
import { useMe } from "@/components/admin/AdminShell";
import { Empty, Loading } from "@/components/admin/ui";
import InvoiceTable from "@/components/admin/InvoiceTable";
import { Customer, Invoice, money } from "@/lib/admin/options";

export default function Dashboard() {
  const me = useMe();
  const [data, setData] = useState<{ customers: Customer[]; invoices: Invoice[] } | null>(null);

  useEffect(() => {
    Promise.all([
      api<{ customers: Customer[] }>("/api/admin/customers"),
      api<{ invoices: Invoice[] }>("/api/admin/invoices"),
    ])
      .then(([c, i]) => setData({ customers: c.customers, invoices: i.invoices }))
      .catch(() => setData({ customers: [], invoices: [] }));
  }, []);

  const live = data?.invoices.filter((i) => i.status !== "Cancelled") || [];
  const billed = live.reduce((s, i) => s + i.total, 0);
  const outstanding = live
    .filter((i) => i.status !== "Paid")
    .reduce((s, i) => s + Math.max(0, i.total - (i.esps + i.cb + i.voucher)), 0);

  return (
    <>
      <div className="ea-page-head">
        <div>
          <h1>Hello{me ? `, ${me.name.split(" ")[0]}` : ""}</h1>
          <p>Here is what is happening at Euro Bangla Travels.</p>
        </div>
        <Link className="ea-btn ea-btn-primary" href="/admin/customers"><i className="fas fa-plus" /> New contact</Link>
      </div>
      {!data ? <Loading /> : (
        <>
          <div className="ea-stats">
            <div className="ea-card ea-stat"><i className="fas fa-address-book" /><div className="ea-stat-label">Customers</div><div className="ea-stat-value">{data.customers.length}</div></div>
            <div className="ea-card ea-stat"><i className="fas fa-file-invoice" /><div className="ea-stat-label">Invoices</div><div className="ea-stat-value">{data.invoices.length}</div></div>
            <div className="ea-card ea-stat"><i className="fas fa-euro-sign" /><div className="ea-stat-label">Total billed</div><div className="ea-stat-value">{money(billed)}</div></div>
            <div className="ea-card ea-stat"><i className="fas fa-hourglass-half" /><div className="ea-stat-label">Outstanding</div><div className="ea-stat-value">{money(outstanding)}</div></div>
          </div>
          <div className="ea-card">
            <div className="ea-card-head">
              <h2>Recent invoices</h2>
              <Link href="/admin/invoices">View all</Link>
            </div>
            {data.invoices.length === 0 ? (
              <Empty icon="fas fa-file-invoice" text="No invoices yet. Add a customer, then create an invoice from their page." />
            ) : (
              <InvoiceTable invoices={data.invoices.slice(0, 8)} showCustomer />
            )}
          </div>
        </>
      )}
    </>
  );
}
