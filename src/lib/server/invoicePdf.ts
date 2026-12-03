// One-page A4 invoice PDF, drawn with pdf-lib (pure JS — runs on Node and Vercel).
// Self-contained on purpose (only depends on pdf-lib) so it can be tested in isolation.
// Layout always fits ONE page: item rows shrink their font/padding as the list grows.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { PDFFont, RGB } from "pdf-lib";

export type PdfCompany = {
  name: string;
  addressLine1: string;
  addressLine2: string;
  phone: string;
  whatsapp?: string;
  email: string;
  website: string;
};

export type PdfInvoice = {
  number: number;
  status: string;
  invoiceDate: string | Date;
  dueDate: string;
  pnr?: string;
  passengerType?: string;
  paymentMethod?: string;
  serviceType?: string;
  esps: number;
  cb: number;
  voucher: number;
  customise: string;
  items: { description: string; quantity: number; price: number }[];
  notes?: string;
  total: number;
  customer?: { prefix?: string; firstName?: string; lastName?: string; email?: string; mobile?: string } | null;
};

// ---------- page + palette ----------
const W = 595.28; // A4 in points
const H = 841.89;
const M = 40; // side margin
const BLUE = rgb(0.09, 0.27, 0.6);
const GREEN = rgb(0.16, 0.6, 0.29);
const INK = rgb(0.1, 0.13, 0.22);
const INK2 = rgb(0.35, 0.39, 0.48);
const INK3 = rgb(0.56, 0.6, 0.68);
const LINE = rgb(0.87, 0.89, 0.93);
const SOFT = rgb(0.95, 0.96, 0.98);
const BLUE_SOFT = rgb(0.91, 0.94, 0.99);
const RED = rgb(0.75, 0.2, 0.2);

const STATUS_COLOR: Record<string, RGB> = {
  Paid: GREEN,
  "Partially Paid": rgb(0.8, 0.52, 0.06),
  Sent: BLUE,
  Cancelled: RED,
  Draft: rgb(0.5, 0.53, 0.6),
};

// ---------- formatting ----------
export const eur = (n: number) => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  const [int, dec] = Math.abs(v).toFixed(2).split(".");
  return `${v < 0 ? "-" : ""}€${int.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${dec}`;
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dmy = (d: string | Date) => {
  const x = new Date(d);
  return isNaN(x.getTime()) ? "" : `${String(x.getUTCDate()).padStart(2, "0")} ${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
};
const qty = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

export async function renderInvoicePdf(inv: PdfInvoice, company: PdfCompany, logoPng?: Uint8Array | null): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const no = `FTR ${inv.number}`;
  doc.setTitle(`Invoice ${no}`);
  doc.setAuthor(company.name);
  doc.setCreator(`${company.name} admin portal`);
  doc.setProducer(company.name);

  const page = doc.addPage([W, H]);
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Standard PDF fonts only cover Latin-1 (+ €). Replace anything else so rendering never crashes.
  const charset = new Set(reg.getCharacterSet());
  const clean = (s: unknown) =>
    String(s ?? "")
      .replace(/[  \t]/g, " ")
      .replace(/[‐-―]/g, "-")
      .replace(/[→➔➡⇒➜]/g, "->")
      .replace(/[←⇐]/g, "<-")
      .replace(/[↔⇄⇔]/g, "<->")
      .replace(/\r/g, "")
      .split("")
      .map((ch) => (ch === "\n" || charset.has(ch.codePointAt(0)!) ? ch : "?"))
      .join("");

  const tw = (s: string, size: number, f: PDFFont = reg) => f.widthOfTextAtSize(clean(s), size);
  const text = (s: string, x: number, y: number, o: { size?: number; font?: PDFFont; color?: RGB; align?: "left" | "right" | "center" } = {}) => {
    const size = o.size ?? 9;
    const font = o.font ?? reg;
    const str = clean(s);
    const w = font.widthOfTextAtSize(str, size);
    const dx = o.align === "right" ? -w : o.align === "center" ? -w / 2 : 0;
    page.drawText(str, { x: x + dx, y, size, font, color: o.color ?? INK });
  };
  const rect = (x: number, y: number, w: number, h: number, color: RGB, border?: RGB) =>
    page.drawRectangle({ x, y, width: w, height: h, color, borderColor: border, borderWidth: border ? 0.75 : 0 });
  const hline = (x1: number, x2: number, y: number, color = LINE, t = 0.75) =>
    page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness: t, color });

  /** Word-wrap into at most `maxLines` lines; the last line gets an ellipsis if cut. */
  const wrap = (s: string, size: number, maxW: number, maxLines: number, font: PDFFont = reg): string[] => {
    const out: string[] = [];
    for (const para of clean(s).split("\n")) {
      let line = "";
      for (const word of para.split(/\s+/).filter(Boolean)) {
        let w = word;
        while (font.widthOfTextAtSize(w, size) > maxW) {
          // very long word: hard-break it
          let i = w.length;
          while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > maxW) i--;
          if (line) { out.push(line); line = ""; }
          out.push(w.slice(0, i));
          w = w.slice(i);
        }
        const cand = line ? `${line} ${w}` : w;
        if (font.widthOfTextAtSize(cand, size) <= maxW) line = cand;
        else { out.push(line); line = w; }
      }
      out.push(line);
    }
    while (out.length > 1 && out[out.length - 1] === "") out.pop();
    if (out.length > maxLines) {
      const cut = out.slice(0, maxLines);
      let last = cut[maxLines - 1];
      while (last && font.widthOfTextAtSize(`${last}…`, size) > maxW) last = last.slice(0, -1);
      cut[maxLines - 1] = `${last}…`;
      return cut;
    }
    return out;
  };

  // =====================================================================
  // 1. Brand bar
  rect(0, H - 6, W * 0.68, 6, BLUE);
  rect(W * 0.68, H - 6, W * 0.32, 6, GREEN);

  // 2. Header: logo + company (left), INVOICE + number + status (right)
  let top = H - 30;
  const logoW = 168;
  const logoH = logoW / 3;
  if (logoPng) {
    try {
      const img = await doc.embedPng(logoPng);
      const h = (logoW * img.height) / img.width;
      page.drawImage(img, { x: M - 6, y: top - h, width: logoW, height: h });
    } catch {
      text(company.name, M, top - 24, { size: 18, font: bold, color: BLUE });
    }
  } else {
    text(company.name, M, top - 24, { size: 18, font: bold, color: BLUE });
  }

  let cy = top - logoH - 10;
  text(company.addressLine1, M, cy, { size: 8.5, color: INK2 });
  text(company.addressLine2, M, (cy -= 11), { size: 8.5, color: INK2 });
  text(`Tel: ${company.phone}${company.whatsapp ? `   WhatsApp: ${company.whatsapp}` : ""}`, M, (cy -= 11), { size: 8.5, color: INK2 });
  text(`${company.email}   ·   ${company.website}`, M, (cy -= 11), { size: 8.5, color: INK2 });

  const R = W - M;
  text("INVOICE", R, top - 24, { size: 26, font: bold, color: BLUE, align: "right" });
  text(`No. ${no}`, R, top - 52, { size: 13, font: bold, color: GREEN, align: "right" });
  // status pill
  const st = (inv.status || "Draft").toUpperCase();
  const stColor = STATUS_COLOR[inv.status] || INK3;
  const pw = tw(st, 8, bold) + 18;
  page.drawRectangle({ x: R - pw, y: top - 82, width: pw, height: 16, borderColor: stColor, borderWidth: 1, color: rgb(1, 1, 1) });
  text(st, R - pw / 2, top - 77, { size: 8, font: bold, color: stColor, align: "center" });

  top = Math.min(cy, top - 82) - 18;
  hline(M, R, top);

  // 3. Bill-to (left) + invoice details grid (right)
  const boxTop = top - 14;
  const colGap = 18;
  const leftW = 210;
  const rightX = M + leftW + colGap;
  const rightW = R - rightX;

  text("BILL TO", M, boxTop - 8, { size: 7.5, font: bold, color: INK3 });
  const c = inv.customer;
  const cname = c ? [c.prefix, c.firstName, c.lastName].filter(Boolean).join(" ") : "—";
  let by = boxTop - 26;
  for (const l of wrap(cname, 12, leftW, 2, bold)) { text(l, M, by, { size: 12, font: bold }); by -= 15; }
  if (c?.email) { text(c.email, M, by, { size: 9, color: INK2 }); by -= 12; }
  if (c?.mobile) { text(c.mobile, M, by, { size: 9, color: INK2 }); by -= 12; }

  const details: [string, string][] = [
    ["Invoice date", dmy(inv.invoiceDate)],
    ["Due date", inv.dueDate || "—"],
    ["PNR", inv.pnr || "—"],
    ["Service", inv.serviceType || "—"],
    ["Passenger", inv.passengerType || "—"],
    ["Payment", inv.paymentMethod || "—"],
  ];
  const cellW = rightW / 3;
  const cellH = 32;
  const gridH = cellH * 2;
  rect(rightX, boxTop - gridH, rightW, gridH, SOFT, LINE);
  details.forEach(([k, v], i) => {
    const cx = rightX + (i % 3) * cellW + 10;
    const ry = boxTop - Math.floor(i / 3) * cellH;
    text(k.toUpperCase(), cx, ry - 12, { size: 6.5, font: bold, color: INK3 });
    text(wrap(v, 9.5, cellW - 16, 1, bold)[0], cx, ry - 25, { size: 9.5, font: bold });
  });
  page.drawLine({ start: { x: rightX, y: boxTop - cellH }, end: { x: R, y: boxTop - cellH }, thickness: 0.75, color: LINE });
  for (let i = 1; i < 3; i++)
    page.drawLine({ start: { x: rightX + i * cellW, y: boxTop }, end: { x: rightX + i * cellW, y: boxTop - gridH }, thickness: 0.75, color: LINE });

  top = Math.min(by, boxTop - gridH) - 20;

  // ---------- reserve the bottom: footer, then totals/notes block ----------
  const FOOTER_TOP = 64;
  const paid = (inv.esps || 0) + (inv.cb || 0) + (inv.voucher || 0);
  const balance = Math.round((inv.total - paid) * 100) / 100;
  const totalRows: [string, string, "normal" | "grand" | "due" | "ok"][] = [["Subtotal", eur(inv.total), "normal"]];
  totalRows.push(["TOTAL", eur(inv.total), "grand"]);
  if (inv.esps) totalRows.push(["Paid in cash", `- ${eur(inv.esps)}`, "normal"]);
  if (inv.cb) totalRows.push(["Paid by card", `- ${eur(inv.cb)}`, "normal"]);
  if (inv.voucher) totalRows.push(["Voucher", `- ${eur(inv.voucher)}`, "normal"]);
  if (paid > 0) totalRows.push(balance > 0.004 ? ["BALANCE DUE", eur(balance), "due"] : ["PAID IN FULL", eur(0), "ok"]);
  const rowH = (k: string) => (k === "grand" || k === "due" || k === "ok" ? 24 : 19);
  const totalsH = totalRows.reduce((s, r) => s + rowH(r[2]), 0);

  const totalsW = 236;
  const notesW = R - M - totalsW - colGap;
  const notesLines = inv.notes?.trim() ? wrap(inv.notes, 8.5, notesW - 20, 9) : [];
  const notesH = notesLines.length ? 26 + notesLines.length * 11 + 8 : 0;
  const bottomBlockH = Math.max(totalsH, notesH);

  // 4. Items table — choose the largest font that fits the space left
  const amountOnly = inv.customise === "Amount only";
  const qLabel = inv.customise === "Hours" ? "Hours" : "Qty";
  const pLabel = inv.customise === "Hours" ? "Rate" : "Unit price";
  const colAmountR = R - 10;
  const colPriceR = amountOnly ? colAmountR : R - 100;
  const colQtyR = R - 190;
  const descW = (amountOnly ? colPriceR - 110 : colQtyR - 50) - (M + 10);
  const headH = 22;
  const items = inv.items.length ? inv.items : [{ description: "—", quantity: 0, price: 0 }];
  const available = top - (FOOTER_TOP + 14 + bottomBlockH + 16) - headH;

  let size = 9.5;
  let pad = 6;
  let maxLines = 3;
  let layout: { lines: string[]; h: number }[] = [];
  let shown = items.length;
  for (;;) {
    const lh = size * 1.25;
    layout = items.map((it) => {
      const lines = wrap(it.description || "—", size, descW, maxLines);
      return { lines, h: lines.length * lh + pad * 2 };
    });
    const need = layout.reduce((s, r) => s + r.h, 0);
    if (need <= available) break;
    if (size > 6.5) { size -= 0.5; pad = Math.max(2.5, pad - 0.5); continue; }
    if (maxLines > 1) { maxLines--; continue; }
    // Still too many rows at the minimum size: show what fits plus a summary row.
    let acc = 0;
    shown = 0;
    for (const r of layout) { if (acc + r.h > available - (size * 1.25 + pad * 2)) break; acc += r.h; shown++; }
    break;
  }

  rect(M, top - headH, R - M, headH, BLUE);
  const hy = top - headH + 7.5;
  text("DESCRIPTION", M + 10, hy, { size: 7.5, font: bold, color: rgb(1, 1, 1) });
  if (!amountOnly) {
    text(qLabel.toUpperCase(), colQtyR, hy, { size: 7.5, font: bold, color: rgb(1, 1, 1), align: "right" });
    text(pLabel.toUpperCase(), colPriceR, hy, { size: 7.5, font: bold, color: rgb(1, 1, 1), align: "right" });
  }
  text("AMOUNT", colAmountR, hy, { size: 7.5, font: bold, color: rgb(1, 1, 1), align: "right" });

  let ry = top - headH;
  const lh = size * 1.25;
  for (let i = 0; i < shown; i++) {
    const it = items[i];
    const r = layout[i];
    if (i % 2 === 1) rect(M, ry - r.h, R - M, r.h, SOFT);
    const base = ry - pad - size * 0.85;
    r.lines.forEach((l, j) => text(l, M + 10, base - j * lh, { size }));
    const amount = amountOnly ? it.price : it.quantity * it.price;
    if (!amountOnly) {
      text(qty(it.quantity), colQtyR, base, { size, color: INK2, align: "right" });
      text(eur(it.price), colPriceR, base, { size, color: INK2, align: "right" });
    }
    text(eur(amount), colAmountR, base, { size, font: bold, align: "right" });
    ry -= r.h;
    hline(M, R, ry);
  }
  if (shown < items.length) {
    const rest = items.slice(shown).reduce((s, it) => s + (amountOnly ? it.price : it.quantity * it.price), 0);
    const h = lh + pad * 2;
    rect(M, ry - h, R - M, h, BLUE_SOFT);
    text(`+ ${items.length - shown} more items`, M + 10, ry - pad - size * 0.85, { size, font: bold, color: BLUE });
    text(eur(rest), colAmountR, ry - pad - size * 0.85, { size, font: bold, align: "right" });
    ry -= h;
  }
  hline(M, R, ry, INK3, 1);

  // 5. Totals (right) + notes (left), directly under the table
  let ty = ry - 16;
  const tx = R - totalsW;
  for (const [label, val, kind] of totalRows) {
    const h = rowH(kind);
    if (kind === "grand") rect(tx, ty - h, totalsW, h, BLUE);
    if (kind === "due") rect(tx, ty - h, totalsW, h, rgb(0.99, 0.93, 0.93));
    if (kind === "ok") rect(tx, ty - h, totalsW, h, rgb(0.9, 0.97, 0.92));
    const color = kind === "grand" ? rgb(1, 1, 1) : kind === "due" ? RED : kind === "ok" ? GREEN : INK2;
    const f = kind === "normal" ? reg : bold;
    const s = kind === "grand" ? 11 : kind === "normal" ? 9 : 9.5;
    const base = ty - h / 2 - s * 0.35;
    text(label, tx + 10, base, { size: kind === "normal" ? 8.5 : 8.5, font: f, color });
    text(val, R - 10, base, { size: s, font: bold, color: kind === "normal" ? INK : color, align: "right" });
    if (kind === "normal") hline(tx, R, ty - h);
    ty -= h;
  }
  if (notesLines.length) {
    const nTop = ry - 16;
    rect(M, nTop - notesH, notesW, notesH, SOFT, LINE);
    text("NOTES", M + 10, nTop - 14, { size: 7, font: bold, color: INK3 });
    notesLines.forEach((l, j) => text(l, M + 10, nTop - 28 - j * 11, { size: 8.5, color: INK2 }));
  }

  // 6. Footer (fixed at the bottom of the page)
  hline(M, R, FOOTER_TOP, LINE);
  text(`Thank you for travelling with ${company.name}`, W / 2, FOOTER_TOP - 16, { size: 9, font: bold, color: BLUE, align: "center" });
  text(
    `${company.name}  ·  ${company.addressLine1}, ${company.addressLine2}  ·  ${company.phone}  ·  ${company.email}`,
    W / 2, FOOTER_TOP - 30, { size: 7, color: INK3, align: "center" }
  );
  text(`Invoice ${no}  ·  issued on ${dmy(inv.invoiceDate)}`, W / 2, FOOTER_TOP - 41, { size: 7, color: INK3, align: "center" });
  rect(0, 0, W * 0.68, 4, BLUE);
  rect(W * 0.68, 0, W * 0.32, 4, GREEN);

  return doc.save();
}
