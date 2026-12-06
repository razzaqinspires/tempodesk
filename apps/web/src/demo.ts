export type DemoUser = { name: string; email: string; role: string };
export type DemoSummary = {
  totalOutstanding: number;
  overdueAmount: number;
  dueNext7Days: number;
  openInvoiceCount: number;
  overdueInvoiceCount: number;
  customerCount: number;
  aging: { key: string; label: string; amount: number }[];
};
export type DemoCustomer = {
  id: string;
  name: string;
  phone?: string;
  outstanding_amount: number;
  invoice_count: number;
};
export type DemoInvoice = {
  id: string;
  invoice_number: string;
  due_date: string;
  customer_name: string;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  payment_status: string;
};

export const DEMO_USER: DemoUser = {
  name: "Dina Pratama",
  email: "demo@tempodesk.app",
  role: "Operator demo"
};

export const DEMO_ORGANIZATION = "CV Sumber Makmur";

export const DEMO_SUMMARY: DemoSummary = {
  totalOutstanding: 20100000,
  overdueAmount: 9300000,
  dueNext7Days: 10800000,
  openInvoiceCount: 6,
  overdueInvoiceCount: 3,
  customerCount: 6,
  aging: [
    { key: "current", label: "Belum jatuh tempo", amount: 10800000 },
    { key: "1-7", label: "1–7 hari terlambat", amount: 2700000 },
    { key: "8-30", label: "8–30 hari terlambat", amount: 4800000 },
    { key: "31-60", label: "31–60 hari terlambat", amount: 1800000 },
    { key: "60+", label: "Lebih dari 60 hari", amount: 0 }
  ]
};

export const DEMO_CUSTOMERS: DemoCustomer[] = [
  { id: "demo-customer-1", name: "PT Sinar Jaya", phone: "0812-3456-7801", outstanding_amount: 6200000, invoice_count: 1 },
  { id: "demo-customer-2", name: "UD Berkah Niaga", phone: "0813-2222-4502", outstanding_amount: 4800000, invoice_count: 1 },
  { id: "demo-customer-3", name: "Toko Maju Bersama", phone: "0821-7788-1603", outstanding_amount: 3600000, invoice_count: 1 },
  { id: "demo-customer-4", name: "CV Mitra Sejahtera", phone: "0811-9000-7104", outstanding_amount: 2700000, invoice_count: 1 },
  { id: "demo-customer-5", name: "Toko Rejeki Baru", phone: "0852-1133-2805", outstanding_amount: 1800000, invoice_count: 1 },
  { id: "demo-customer-6", name: "PT Sumber Pangan", phone: "0812-9900-1206", outstanding_amount: 1000000, invoice_count: 1 }
];

export const DEMO_INVOICES: DemoInvoice[] = [
  { id: "demo-invoice-1", invoice_number: "INV-2026-0081", due_date: "2026-12-10", customer_name: "PT Sinar Jaya", total_amount: 8500000, paid_amount: 2300000, outstanding_amount: 6200000, payment_status: "Sebagian" },
  { id: "demo-invoice-2", invoice_number: "INV-2026-0080", due_date: "2026-11-30", customer_name: "UD Berkah Niaga", total_amount: 4800000, paid_amount: 0, outstanding_amount: 4800000, payment_status: "Terlambat" },
  { id: "demo-invoice-3", invoice_number: "INV-2026-0078", due_date: "2026-12-08", customer_name: "Toko Maju Bersama", total_amount: 6100000, paid_amount: 2500000, outstanding_amount: 3600000, payment_status: "Sebagian" },
  { id: "demo-invoice-4", invoice_number: "INV-2026-0077", due_date: "2026-11-25", customer_name: "CV Mitra Sejahtera", total_amount: 3200000, paid_amount: 500000, outstanding_amount: 2700000, payment_status: "Terlambat" },
  { id: "demo-invoice-5", invoice_number: "INV-2026-0075", due_date: "2026-12-02", customer_name: "Toko Rejeki Baru", total_amount: 2400000, paid_amount: 600000, outstanding_amount: 1800000, payment_status: "Terlambat" },
  { id: "demo-invoice-6", invoice_number: "INV-2026-0072", due_date: "2026-12-15", customer_name: "PT Sumber Pangan", total_amount: 1000000, paid_amount: 0, outstanding_amount: 1000000, payment_status: "Belum lunas" }
];

export type DemoReceivable = {
  invoice_id: string;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string | null;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  days_overdue: number;
  last_note: string | null;
  last_outcome: string | null;
  next_follow_up_date: string | null;
};

export const DEMO_RECEIVABLES: DemoReceivable[] = [
  {
    invoice_id: "demo-invoice-1", invoice_number: "INV-2026-0081", issue_date: "2026-11-10",
    due_date: "2026-12-10", customer_id: "demo-customer-1", customer_name: "PT Sinar Jaya",
    customer_phone: "0812-3456-7801", total_amount: 8500000, paid_amount: 2300000,
    outstanding_amount: 6200000, days_overdue: 0, last_note: "Pelanggan meminta salinan faktur.",
    last_outcome: "other", next_follow_up_date: "2026-12-08"
  },
  {
    invoice_id: "demo-invoice-2", invoice_number: "INV-2026-0080", issue_date: "2026-11-01",
    due_date: "2026-11-30", customer_id: "demo-customer-2", customer_name: "UD Berkah Niaga",
    customer_phone: "0813-2222-4502", total_amount: 4800000, paid_amount: 0,
    outstanding_amount: 4800000, days_overdue: 6, last_note: "Belum ada jawaban saat dihubungi.",
    last_outcome: "no_answer", next_follow_up_date: "2026-12-07"
  },
  {
    invoice_id: "demo-invoice-3", invoice_number: "INV-2026-0078", issue_date: "2026-11-08",
    due_date: "2026-12-08", customer_id: "demo-customer-3", customer_name: "Toko Maju Bersama",
    customer_phone: "0821-7788-1603", total_amount: 6100000, paid_amount: 2500000,
    outstanding_amount: 3600000, days_overdue: 0, last_note: "Pelanggan mengonfirmasi penerimaan barang.",
    last_outcome: "other", next_follow_up_date: "2026-12-08"
  },
  {
    invoice_id: "demo-invoice-4", invoice_number: "INV-2026-0077", issue_date: "2026-10-20",
    due_date: "2026-11-25", customer_id: "demo-customer-4", customer_name: "CV Mitra Sejahtera",
    customer_phone: "0811-9000-7104", total_amount: 3200000, paid_amount: 500000,
    outstanding_amount: 2700000, days_overdue: 11, last_note: "Pelanggan menjanjikan pembayaran bertahap.",
    last_outcome: "promised_to_pay", next_follow_up_date: "2026-12-09"
  },
  {
    invoice_id: "demo-invoice-5", invoice_number: "INV-2026-0075", issue_date: "2026-11-02",
    due_date: "2026-12-02", customer_id: "demo-customer-5", customer_name: "Toko Rejeki Baru",
    customer_phone: "0852-1133-2805", total_amount: 2400000, paid_amount: 600000,
    outstanding_amount: 1800000, days_overdue: 4, last_note: "Perlu konfirmasi jadwal transfer.",
    last_outcome: "promised_to_pay", next_follow_up_date: "2026-12-06"
  },
  {
    invoice_id: "demo-invoice-6", invoice_number: "INV-2026-0072", issue_date: "2026-11-28",
    due_date: "2026-12-15", customer_id: "demo-customer-6", customer_name: "PT Sumber Pangan",
    customer_phone: "0812-9900-1206", total_amount: 1000000, paid_amount: 0,
    outstanding_amount: 1000000, days_overdue: 0, last_note: null, last_outcome: null,
    next_follow_up_date: null
  }
];
