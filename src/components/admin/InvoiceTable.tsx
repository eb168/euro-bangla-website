"use client";
import { useRouter } from "next/navigation";
import { fmtDate } from "./api";
import { Badge } from "./ui";
import { Invoice, fullName, invoiceNo, money } from "@/lib/admin/options";

export default function InvoiceTable({ invoices, showCustomer }: { invoices: Invoice[]; showCustomer?: boolean }) {
  const router = useRouter();
  return (
    <div className="ea-table-wrap">
      <table className="ea-table">
        <thead>
          <tr>
            <th>Invoice</th>
            {showCustomer && <th>Customer</th>}
            <th>Date</th>
            <th>Service</th>
            <th>PNR</th>
            <th>Status</th>
            <th className="num">Total</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {invoices.map((i) => (
            <tr key={i._id} style={{ cursor: "pointer" }} onClick={() => router.push(`/admin/invoices/${i._id}`)}>
              <td><b>N# {invoiceNo(i.number)}</b></td>
              {showCustomer && <td>{fullName(i.customer) || <span className="ea-muted">Deleted</span>}</td>}
              <td className="ea-muted">{fmtDate(i.invoiceDate)}</td>
              <td>{i.serviceType || <span className="ea-muted">—</span>}</td>
              <td>{i.pnr || <span className="ea-muted">—</span>}</td>
              <td><Badge value={i.status} /></td>
              <td className="num"><b>{money(i.total)}</b></td>
              <td className="actions" onClick={(e) => e.stopPropagation()}>
                <a className="ea-icon-btn" title="View PDF" href={`/api/admin/invoices/${i._id}/pdf`} target="_blank" rel="noopener">
                  <i className="fas fa-file-pdf" />
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
