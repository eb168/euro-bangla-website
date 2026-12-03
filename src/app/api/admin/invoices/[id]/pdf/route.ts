import { readFile } from "fs/promises";
import path from "path";
import { getDb, toObjectId } from "@/lib/server/db";
import { bad, requireAdmin } from "@/lib/server/auth";
import { PdfInvoice, renderInvoicePdf } from "@/lib/server/invoicePdf";
import { COMPANY } from "@/data/company";

export const runtime = "nodejs";

const LOGO_PATH = "/assets/img/logo/euro-bangla-logo-invoice.png";
let logoCache: Uint8Array | null = null;

async function loadLogo(origin: string): Promise<Uint8Array | null> {
  if (logoCache) return logoCache;
  try {
    logoCache = new Uint8Array(await readFile(path.join(process.cwd(), "public", LOGO_PATH)));
  } catch {
    // Serverless bundles may not ship /public on disk — fetch it from our own site instead.
    const res = await fetch(new URL(LOGO_PATH, origin)).catch(() => null);
    if (res?.ok) logoCache = new Uint8Array(await res.arrayBuffer());
  }
  return logoCache;
}

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/admin/invoices/:id/pdf  (?download=1 to download instead of opening in the browser) */
export async function GET(req: Request, { params }: Ctx) {
  const g = await requireAdmin();
  if (g.error) return g.error;
  const id = toObjectId((await params).id);
  if (!id) return bad("Invoice not found", 404);

  const db = await getDb();
  const invoice = await db.collection("invoices").findOne({ _id: id });
  if (!invoice) return bad("Invoice not found", 404);
  const customer = await db.collection("customers").findOne({ _id: invoice.customerId });

  const url = new URL(req.url);
  const bytes = await renderInvoicePdf(
    { ...(invoice as unknown as PdfInvoice), customer: customer as PdfInvoice["customer"] },
    {
      name: COMPANY.name,
      addressLine1: COMPANY.addressLine1,
      addressLine2: COMPANY.addressLine2,
      phone: COMPANY.phone,
      whatsapp: COMPANY.whatsapp1,
      email: COMPANY.email,
      website: COMPANY.website,
    },
    await loadLogo(url.origin)
  );

  const who = [customer?.lastName, customer?.firstName].filter(Boolean).join("-").replace(/[^A-Za-z0-9-]/g, "");
  const filename = `Invoice-FTR-${invoice.number}${who ? `-${who}` : ""}.pdf`;
  const disposition = url.searchParams.get("download") ? "attachment" : "inline";

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
