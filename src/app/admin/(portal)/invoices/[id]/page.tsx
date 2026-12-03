"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import InvoiceEditor from "@/components/admin/InvoiceEditor";
import { api } from "@/components/admin/api";
import { Empty, Loading } from "@/components/admin/ui";
import type { Customer, Invoice } from "@/lib/admin/options";

export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [invoice, setInvoice] = useState<(Invoice & { customer: Customer | null }) | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    api<{ invoice: Invoice & { customer: Customer | null } }>(`/api/admin/invoices/${id}`)
      .then((r) => setInvoice(r.invoice))
      .catch(() => setMissing(true));
  }, [id]);

  if (missing)
    return (
      <Empty icon="fas fa-file-excel" text="This invoice does not exist.">
        <Link className="ea-btn" href="/admin/invoices">Back to invoices</Link>
      </Empty>
    );
  if (!invoice) return <Loading />;
  return <InvoiceEditor key={invoice._id} invoice={invoice} customer={invoice.customer} />;
}
