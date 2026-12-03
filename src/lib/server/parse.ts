import "server-only";
import { isEmail, num, pick, str } from "./auth";
import {
  CUSTOMER_STATUSES,
  CUSTOMISE,
  DUE_DATES,
  INVOICE_STATUSES,
  PASSENGER_TYPES,
  PAYMENT_METHODS,
  PREFIXES,
  SERVICE_TYPES,
} from "@/lib/admin/options";

/** Invoice PDFs use standard Latin fonts; Bangla/Arabic/etc. would print as "?". */
const nonLatin = (s: string) =>
  [...s].some((ch) => {
    const c = ch.codePointAt(0)!;
    if (c <= 0x024f) return false; // Basic Latin, Latin-1, Latin Extended A/B
    if (c >= 0x2000 && c <= 0x206f) return false; // general punctuation (dashes, quotes)
    if (c >= 0x2190 && c <= 0x21ff) return false; // arrows (printed as ->)
    return ![0x20ac, 0x2122, 0x2794, 0x279c, 0x27a1].includes(c); // euro, TM, heavy arrows
  });

type Result<T> = { data: T; error?: never } | { data?: never; error: string };

export function parseCustomer(b: Record<string, unknown>): Result<Record<string, unknown>> {
  const data = {
    status: pick(b.status, CUSTOMER_STATUSES, "Active"),
    prefix: (PREFIXES as readonly string[]).includes(String(b.prefix)) ? String(b.prefix) : "",
    firstName: str(b.firstName, 100),
    lastName: str(b.lastName, 100),
    mobile: str(b.mobile, 40),
    email: str(b.email, 200).toLowerCase(),
  };
  if (!data.firstName) return { error: "First name is required" };
  if (nonLatin(data.firstName) || nonLatin(data.lastName))
    return { error: "Write the name in English letters (e.g. Rahim, not রহিম) — it is printed on invoices" };
  if (data.email && !isEmail(data.email)) return { error: "Email address is not valid" };
  if (data.mobile && !/^[+\d][\d\s().-]{5,}$/.test(data.mobile)) return { error: "Mobile number is not valid" };
  return { data };
}

const opt = (v: unknown, list: readonly string[]) => (list.includes(String(v)) ? String(v) : "");

export function parseInvoice(b: Record<string, unknown>): Result<Record<string, unknown>> {
  const rawItems = Array.isArray(b.items) ? b.items.slice(0, 200) : [];
  const items = rawItems
    .map((i: Record<string, unknown>) => ({
      description: str(i?.description, 500),
      quantity: num(i?.quantity),
      price: num(i?.price),
    }))
    .filter((i) => i.description || i.price);
  if (items.some((i) => nonLatin(i.description)) || nonLatin(str(b.notes, 2000)))
    return { error: "Write descriptions and notes in English letters — Bangla text cannot be printed on the PDF invoice" };
  const customise = pick(b.customise, CUSTOMISE, "Quantity");
  const subtotal = Math.round(
    items.reduce((s, i) => s + (customise === "Amount only" ? i.price : i.quantity * i.price), 0) * 100
  ) / 100;

  const date = new Date(String(b.invoiceDate || ""));
  const data = {
    status: pick(b.status, INVOICE_STATUSES, "Draft"),
    invoiceDate: isNaN(date.getTime()) ? new Date() : date,
    dueDate: pick(b.dueDate, DUE_DATES, "Due on receipt"),
    pnr: str(b.pnr, 40).toUpperCase(),
    passengerType: opt(b.passengerType, PASSENGER_TYPES),
    paymentMethod: opt(b.paymentMethod, PAYMENT_METHODS),
    serviceType: opt(b.serviceType, SERVICE_TYPES),
    esps: num(b.esps),
    cb: num(b.cb),
    voucher: num(b.voucher),
    costPrice: num(b.costPrice),
    source: str(b.source, 200),
    vendeur: str(b.vendeur, 100),
    customise,
    items,
    notes: str(b.notes, 2000),
    subtotal,
    total: subtotal,
  };
  return { data };
}
