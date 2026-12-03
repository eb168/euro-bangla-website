"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import InvoiceEditor from "@/components/admin/InvoiceEditor";
import { api } from "@/components/admin/api";
import { Loading } from "@/components/admin/ui";
import type { Customer } from "@/lib/admin/options";

function NewInvoice() {
  const customerId = useSearchParams().get("customerId");
  const [customer, setCustomer] = useState<Customer | null | undefined>(customerId ? undefined : null);

  useEffect(() => {
    if (!customerId) return;
    api<{ customer: Customer }>(`/api/admin/customers/${customerId}`)
      .then((r) => setCustomer(r.customer))
      .catch(() => setCustomer(null));
  }, [customerId]);

  if (customer === undefined) return <Loading />;
  return <InvoiceEditor customer={customer} />;
}

export default function NewInvoicePage() {
  return (
    <Suspense fallback={<Loading />}>
      <NewInvoice />
    </Suspense>
  );
}
