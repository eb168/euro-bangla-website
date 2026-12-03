// Shared select options for the admin portal (used by both API and UI).

export const CUSTOMER_STATUSES = ["Active", "Lead", "Inactive"] as const;
export const PREFIXES = ["Mr", "Mrs", "Ms", "Miss", "Dr"] as const;

export const INVOICE_STATUSES = ["Draft", "Sent", "Partially Paid", "Paid", "Cancelled"] as const;
export const DUE_DATES = ["Due on receipt", "Net 7", "Net 15", "Net 30", "Net 60"] as const;
export const PASSENGER_TYPES = ["Adult", "Child", "Infant", "Student", "Senior"] as const;
export const PAYMENT_METHODS = ["Cash (ESPS)", "Card (CB)", "Voucher", "Bank Transfer", "Mixed"] as const;
export const SERVICE_TYPES = ["Flight", "Hotel", "Visa", "Hajj & Umrah", "Tour Package", "Bus", "Other"] as const;
export const CUSTOMISE = ["Quantity", "Hours", "Amount only"] as const;

export type Customer = {
  _id: string;
  status: (typeof CUSTOMER_STATUSES)[number];
  prefix: string;
  firstName: string;
  lastName: string;
  mobile: string;
  email: string;
  createdAt: string;
  updatedAt: string;
  invoiceCount?: number;
};

export type InvoiceItem = { description: string; quantity: number; price: number };

export type Invoice = {
  _id: string;
  number: number;
  customerId: string;
  status: (typeof INVOICE_STATUSES)[number];
  invoiceDate: string;
  dueDate: string;
  pnr: string;
  passengerType: string;
  paymentMethod: string;
  serviceType: string;
  esps: number;
  cb: number;
  voucher: number;
  costPrice: number;
  source: string;
  vendeur: string;
  customise: (typeof CUSTOMISE)[number];
  items: InvoiceItem[];
  notes: string;
  subtotal: number;
  total: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  customer?: Pick<Customer, "_id" | "prefix" | "firstName" | "lastName" | "email" | "mobile">;
};

export type TeamMember = {
  _id: string;
  name: string;
  email: string;
  role: "superadmin" | "admin";
  active: boolean;
  createdAt: string;
};

export const invoiceNo = (n: number) => `FTR ${n}`;
export const money = (n: number) =>
  (Number(n) || 0).toLocaleString("en-GB", { style: "currency", currency: "EUR" });
export const fullName = (c?: Pick<Customer, "prefix" | "firstName" | "lastName"> | null) =>
  c ? [c.prefix, c.firstName, c.lastName].filter(Boolean).join(" ") : "";
