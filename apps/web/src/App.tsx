import { useEffect, useMemo, useState } from "react";
import { api, formatIDR, shortDate } from "./api";
import {
  DEMO_CUSTOMERS,
  DEMO_INVOICES,
  DEMO_ORGANIZATION,
  DEMO_RECEIVABLES,
  DEMO_SUMMARY,
  DEMO_USER
} from "./demo";

type User = { name: string; email: string; role: string };
type Summary = {
  totalOutstanding: number;
  overdueAmount: number;
  dueNext7Days: number;
  openInvoiceCount: number;
  overdueInvoiceCount: number;
  customerCount: number;
  aging: { key: string; label: string; amount: number }[];
};
type Customer = { id: string; name: string; phone?: string; outstanding_amount: number; invoice_count: number };
type Invoice = {
  id: string;
  invoice_number: string;
  due_date: string;
  customer_name: string;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  payment_status: string;
};
type AuthResult = { token: string; user: User; organization: { name: string } };
type InvoiceLine = { id: string; description: string; quantity: number; unit_price: number; line_total: number };
type InvoicePayment = { id: string; amount: number; payment_date: string; method: string; reference?: string | null; notes?: string | null; created_at?: string };
type InvoiceCollectionNote = { id: string; note: string; outcome: string | null; next_follow_up_date: string | null; created_at?: string };
type InvoiceDetail = {
  invoice: Invoice & { issue_date: string; customer_phone?: string | null; status: string };
  items: InvoiceLine[];
  payments: InvoicePayment[];
  collectionNotes: InvoiceCollectionNote[];
};
type Receivable = {
  invoice_id: string;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  customer_id: string;
  customer_name: string;
  customer_phone?: string | null;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  days_overdue: number;
  last_note?: string | null;
  last_outcome?: string | null;
  next_follow_up_date?: string | null;
};


const DEMO_SESSION_KEY = "tempodesk_demo_mode";
const APP_VERSION = "0.4.0";

export default function App() {
  const [isDemo, setIsDemo] = useState(() => localStorage.getItem(DEMO_SESSION_KEY) === "true");
  const [token, setToken] = useState(() =>
    localStorage.getItem(DEMO_SESSION_KEY) === "true" ? "" : (localStorage.getItem("tempodesk_token") || "")
  );
  const [user, setUser] = useState<User | null>(null);
  const [org, setOrg] = useState("");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [collectionFilter, setCollectionFilter] = useState<"all" | "overdue" | "followup">("all");
  const [collectionQuery, setCollectionQuery] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerQuery, setCustomerQuery] = useState("");
  const [section, setSection] = useState<"overview" | "customers" | "invoices" | "collections">("overview");
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [invoiceDetail, setInvoiceDetail] = useState<InvoiceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailSuccess, setDetailSuccess] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [formMode, setFormMode] = useState<"payment" | "note" | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(() => localDateISO());
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [collectionNoteText, setCollectionNoteText] = useState("");
  const [collectionOutcome, setCollectionOutcome] = useState("promised_to_pay");
  const [nextFollowUpDate, setNextFollowUpDate] = useState("");

  async function refresh() {
    if (isDemo) {
      setSummary(DEMO_SUMMARY);
      setCustomers(DEMO_CUSTOMERS);
      setInvoices(DEMO_INVOICES);
      setReceivables(DEMO_RECEIVABLES);
      setError("");
      return;
    }
    const [s, c, i, r] = await Promise.all([
      api<{ summary: Summary }>("/api/dashboard/summary"),
      api<{ customers: Customer[] }>("/api/customers"),
      api<{ invoices: Invoice[] }>("/api/invoices"),
      api<{ receivables: Receivable[] }>("/api/collections")
    ]);
    setSummary(s.summary);
    setCustomers(c.customers);
    setInvoices(i.invoices);
    setReceivables(r.receivables);
  }

  useEffect(() => {
    if (isDemo) {
      localStorage.removeItem("tempodesk_token");
      setUser(DEMO_USER);
      setOrg(DEMO_ORGANIZATION);
      setSummary(DEMO_SUMMARY);
      setCustomers(DEMO_CUSTOMERS);
      setInvoices(DEMO_INVOICES);
      setReceivables(DEMO_RECEIVABLES);
      setError("");
      return;
    }
    if (!token) return;
    let active = true;
    api<{ user: User; organization: { name: string } }>("/api/auth/me")
      .then(async (result) => {
        if (!active) return;
        setUser(result.user);
        setOrg(result.organization.name);
        await refresh();
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Sesi tidak dapat diverifikasi.");
        localStorage.removeItem("tempodesk_token");
        setToken("");
        setUser(null);
      });
    return () => {
      active = false;
    };
  }, [token, isDemo]);

  async function authenticate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const path = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const body = mode === "register"
        ? { organizationName, fullName, email, password }
        : { email, password };
      const result = await api<AuthResult>(path, { method: "POST", body: JSON.stringify(body) });
      localStorage.removeItem(DEMO_SESSION_KEY);
      localStorage.setItem("tempodesk_token", result.token);
      setIsDemo(false);
      setToken(result.token);
      setUser(result.user);
      setOrg(result.organization.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Autentikasi gagal.");
    } finally {
      setBusy(false);
    }
  }

  function startDemo() {
    localStorage.removeItem("tempodesk_token");
    localStorage.setItem(DEMO_SESSION_KEY, "true");
    setToken("");
    setIsDemo(true);
    setUser(DEMO_USER);
    setOrg(DEMO_ORGANIZATION);
    setSummary(DEMO_SUMMARY);
    setCustomers(DEMO_CUSTOMERS);
    setInvoices(DEMO_INVOICES);
      setReceivables(DEMO_RECEIVABLES);
    setSection("overview");
    setError("");
  }

  async function addCustomer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isDemo) return;
    setError("");
    try {
      await api("/api/customers", {
        method: "POST",
        body: JSON.stringify({ name: customerName, phone: customerPhone || undefined })
      });
      setCustomerName("");
      setCustomerPhone("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambahkan pelanggan.");
    }
  }

  async function openInvoiceDetail(invoice: Invoice) {
    setSelectedInvoice(invoice);
    setInvoiceDetail(null);
    setDetailError("");
    setDetailSuccess("");
    setFormMode(null);
    setDetailLoading(true);
    setPaymentAmount("");
    setPaymentDate(localDateISO());
    setPaymentReference("");
    setPaymentNotes("");
    setCollectionNoteText("");
    setNextFollowUpDate("");
    try {
      if (isDemo) {
        const receivable = receivables.find((item) => item.invoice_id === invoice.id);
        const customer = customers.find((item) => item.id === receivable?.customer_id);
        const seededPayments: InvoicePayment[] = invoice.paid_amount > 0
          ? [{ id: "demo-payment-seed-" + invoice.id, amount: invoice.paid_amount, payment_date: "2026-12-01", method: "bank_transfer", reference: "DEMO-SEED", notes: "Pembayaran simulasi awal", created_at: "2026-12-01T09:00:00.000Z" }]
          : [];
        const seededNotes: InvoiceCollectionNote[] = receivable?.last_note
          ? [{ id: "demo-note-seed-" + invoice.id, note: receivable.last_note, outcome: receivable.last_outcome || null, next_follow_up_date: receivable.next_follow_up_date || null, created_at: "2026-12-05T09:00:00.000Z" }]
          : [];
        setInvoiceDetail({
          invoice: { ...invoice, issue_date: receivable?.issue_date || "2026-11-01", customer_phone: customer?.phone || null, status: "issued" },
          items: [],
          payments: seededPayments,
          collectionNotes: seededNotes
        });
      } else {
        const result = await api<InvoiceDetail>("/api/invoices/" + encodeURIComponent(invoice.id));
        setInvoiceDetail(result);
      }
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Detail faktur tidak dapat dimuat.");
    } finally {
      setDetailLoading(false);
    }
  }

  async function submitPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invoiceDetail || !selectedInvoice) return;
    const amount = Number(paymentAmount);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setDetailError("Nominal pembayaran harus berupa bilangan Rupiah bulat yang lebih besar dari nol.");
      return;
    }
    if (amount > invoiceDetail.invoice.outstanding_amount) {
      setDetailError("Nominal pembayaran melebihi sisa piutang faktur.");
      return;
    }
    setActionBusy(true);
    setDetailError("");
    setDetailSuccess("");
    try {
      if (isDemo) {
        const remaining = invoiceDetail.invoice.outstanding_amount - amount;
        const paid = invoiceDetail.invoice.paid_amount + amount;
        const wasOverdue = selectedInvoice.payment_status === "overdue" || selectedInvoice.payment_status === "Terlambat";
        const nextStatus = remaining === 0 ? "paid" : paid > 0 ? "partial" : wasOverdue ? "overdue" : "unpaid";
        const updatedInvoice: Invoice = { ...selectedInvoice, paid_amount: paid, outstanding_amount: remaining, payment_status: nextStatus };
        const payment: InvoicePayment = {
          id: "demo-payment-" + Date.now(),
          amount,
          payment_date: paymentDate,
          method: paymentMethod,
          reference: paymentReference || null,
          notes: paymentNotes || null,
          created_at: new Date().toISOString()
        };
        setInvoices((current) => current.map((item) => item.id === selectedInvoice.id ? updatedInvoice : item));
        setReceivables((current) => current
          .map((item) => item.invoice_id === selectedInvoice.id ? { ...item, paid_amount: paid, outstanding_amount: remaining } : item)
          .filter((item) => item.outstanding_amount > 0));
        setSummary((current) => {
          if (!current) return current;
          const receipt = receivables.find((item) => item.invoice_id === selectedInvoice.id);
          const wasLate = (receipt?.days_overdue || 0) > 0;
          const bucketKey = !wasLate ? "current" : (receipt!.days_overdue <= 7 ? "1-7" : receipt!.days_overdue <= 30 ? "8-30" : receipt!.days_overdue <= 60 ? "31-60" : "60+");
          return {
            ...current,
            totalOutstanding: Math.max(0, current.totalOutstanding - amount),
            overdueAmount: wasLate ? Math.max(0, current.overdueAmount - amount) : current.overdueAmount,
            openInvoiceCount: remaining === 0 ? Math.max(0, current.openInvoiceCount - 1) : current.openInvoiceCount,
            overdueInvoiceCount: wasLate && remaining === 0 ? Math.max(0, current.overdueInvoiceCount - 1) : current.overdueInvoiceCount,
            aging: current.aging.map((item) => item.key === bucketKey ? { ...item, amount: Math.max(0, item.amount - amount) } : item)
          };
        });
        setInvoiceDetail((current) => current ? {
          ...current,
          invoice: { ...current.invoice, paid_amount: paid, outstanding_amount: remaining },
          payments: [payment, ...current.payments]
        } : current);
        setSelectedInvoice(updatedInvoice);
      } else {
        await api("/api/invoices/" + encodeURIComponent(selectedInvoice.id) + "/payments", {
          method: "POST",
          body: JSON.stringify({
            amount,
            paymentDate,
            method: paymentMethod,
            reference: paymentReference || undefined,
            notes: paymentNotes || undefined
          })
        });
        await refresh();
        const updated = await api<InvoiceDetail>("/api/invoices/" + encodeURIComponent(selectedInvoice.id));
        setInvoiceDetail(updated);
        setSelectedInvoice({
          ...selectedInvoice,
          paid_amount: updated.invoice.paid_amount,
          outstanding_amount: updated.invoice.outstanding_amount,
          payment_status: updated.invoice.outstanding_amount === 0 ? "paid" : "partial"
        });
      }
      setPaymentAmount("");
      setPaymentReference("");
      setPaymentNotes("");
      setFormMode(null);
      setDetailSuccess("Pembayaran berhasil dicatat" + (isDemo ? " dalam simulasi." : "."));
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Pembayaran tidak dapat dicatat.");
    } finally {
      setActionBusy(false);
    }
  }

  async function submitCollectionNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invoiceDetail || !selectedInvoice) return;
    const noteText = collectionNoteText.trim();
    if (noteText.length < 2) {
      setDetailError("Catatan penagihan minimal 2 karakter.");
      return;
    }
    setActionBusy(true);
    setDetailError("");
    setDetailSuccess("");
    try {
      const note: InvoiceCollectionNote = {
        id: "note-" + Date.now(),
        note: noteText,
        outcome: collectionOutcome,
        next_follow_up_date: nextFollowUpDate || null,
        created_at: new Date().toISOString()
      };
      if (isDemo) {
        setReceivables((current) => current.map((item) => item.invoice_id === selectedInvoice.id
          ? { ...item, last_note: noteText, last_outcome: collectionOutcome, next_follow_up_date: nextFollowUpDate || null }
          : item));
        setInvoiceDetail((current) => current ? { ...current, collectionNotes: [note, ...current.collectionNotes] } : current);
      } else {
        await api("/api/invoices/" + encodeURIComponent(selectedInvoice.id) + "/collection-notes", {
          method: "POST",
          body: JSON.stringify({
            note: noteText,
            outcome: collectionOutcome,
            nextFollowUpDate: nextFollowUpDate || null
          })
        });
        await refresh();
        const updated = await api<InvoiceDetail>("/api/invoices/" + encodeURIComponent(selectedInvoice.id));
        setInvoiceDetail(updated);
      }
      setCollectionNoteText("");
      setNextFollowUpDate("");
      setFormMode(null);
      setDetailSuccess("Aktivitas penagihan berhasil disimpan" + (isDemo ? " dalam simulasi." : "."));
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Catatan penagihan tidak dapat disimpan.");
    } finally {
      setActionBusy(false);
    }
  }

  function logout() {
    localStorage.removeItem("tempodesk_token");
    localStorage.removeItem(DEMO_SESSION_KEY);
    setToken("");
    setIsDemo(false);
    setUser(null);
    setOrg("");
    setSummary(null);
    setCustomers([]);
    setInvoices([]);
    setReceivables([]);
    setSelectedInvoice(null);
    setInvoiceDetail(null);
    setFormMode(null);
    setError("");
    setSection("overview");
  }

  const filteredCustomers = useMemo(() => {
    const query = customerQuery.trim().toLowerCase();
    if (!query) return customers;
    return customers.filter((customer) =>
      customer.name.toLowerCase().includes(query) || (customer.phone || "").toLowerCase().includes(query)
    );
  }, [customers, customerQuery]);

  const filteredReceivables = useMemo(() => {
    const query = collectionQuery.trim().toLowerCase();
    return receivables.filter((item) => {
      const matchesFilter = collectionFilter === "all"
        || (collectionFilter === "overdue" && item.days_overdue > 0)
        || (collectionFilter === "followup" && Boolean(item.next_follow_up_date));
      const matchesQuery = !query
        || item.customer_name.toLowerCase().includes(query)
        || item.invoice_number.toLowerCase().includes(query);
      return matchesFilter && matchesQuery;
    });
  }, [receivables, collectionFilter, collectionQuery]);
  const overdueReceivableCount = receivables.filter((item) => item.days_overdue > 0).length;
  const receivableBalance = receivables.reduce((total, item) => total + item.outstanding_amount, 0);

  if ((!token && !isDemo) || !user) {
    return (
      <main className="auth-shell">
        <section className="auth-card">
          <div className="auth-brand-row">
            <div className="brand-mark">T</div>
            <span className="brand-version">WORKSPACE PIUTANG · V{APP_VERSION}</span>
          </div>
          <p className="eyebrow">RECEIVABLES MANAGEMENT WORKSPACE</p>
          <h1>TempoDesk</h1>
          <p className="auth-description">
            Pantau piutang, pembayaran parsial, dan tindak lanjut penagihan distributor dalam satu workspace.
          </p>

          <div className="demo-entry">
            <div className="demo-entry-copy">
              <span className="demo-pill"><span className="status-dot" /> DEMO INTERAKTIF</span>
              <strong>Jelajahi TempoDesk tanpa membuat akun</strong>
              <p>Masuk dengan data simulasi. Tidak perlu email, kata sandi, atau koneksi database.</p>
            </div>
            <button className="primary demo-button" type="button" onClick={startDemo}>Masuk mode demo <span aria-hidden="true">→</span></button>
          </div>

          <div className="auth-divider"><span>atau masuk dengan akun bisnis</span></div>
          <div className="tabs" role="tablist" aria-label="Pilihan autentikasi">
            <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Masuk</button>
            <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>Daftar bisnis</button>
          </div>

          <form onSubmit={authenticate}>
            {mode === "register" && (
              <>
                <label>Nama bisnis<input required autoComplete="organization" value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder="Contoh: CV Sumber Makmur" /></label>
                <label>Nama lengkap<input required autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Nama pemilik atau admin" /></label>
              </>
            )}
            <label>Email<input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@perusahaan.co.id" /></label>
            <label>Kata sandi<input type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={mode === "register" ? 10 : 1} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "register" ? "Minimal 10 karakter" : "Masukkan kata sandi"} /></label>
            <button className="primary full" type="submit" disabled={busy}>{busy ? "Memproses…" : mode === "register" ? "Buat akun bisnis" : "Masuk ke TempoDesk"}</button>
          </form>
          {error && <p className="error auth-error" role="alert">{error}</p>}
          <p className="fine-print">Akun demo menggunakan data contoh lokal dan tidak terhubung ke data bisnis.</p>
        </section>
        <p className="auth-footer">TempoDesk · Workspace operasional piutang distributor</p>
      </main>
    );
  }

  const agingMax = Math.max(1, ...(summary?.aging.map((item) => item.amount) || [1]));


  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark small">T</span>
          <div><b>TempoDesk</b><small>Receivables workspace</small></div>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <div className="org-card">
          <span className="org-avatar">{org.slice(0, 1).toUpperCase()}</span>
          <span><b>{org}</b><small>{isDemo ? "Lingkungan simulasi" : "Workspace bisnis"}</small></span>
        </div>
        <nav aria-label="Navigasi utama">
          <button className={section === "overview" ? "selected" : ""} onClick={() => setSection("overview")}><span className="nav-icon">▦</span><span>Ringkasan</span></button>
          <button className={section === "customers" ? "selected" : ""} onClick={() => setSection("customers")}><span className="nav-icon">♙</span><span>Pelanggan</span></button>
          <button className={section === "invoices" ? "selected" : ""} onClick={() => setSection("invoices")}><span className="nav-icon">▤</span><span>Faktur & piutang</span></button>
          <button className={section === "collections" ? "selected" : ""} onClick={() => setSection("collections")}><span className="nav-icon">◷</span><span>Penagihan</span></button>
        </nav>
        <div className="sidebar-bottom">
          <div className="profile">
            <span className="profile-avatar">{(user.name || "U").slice(0, 1).toUpperCase()}</span>
            <span><b>{user.name}</b><small>{isDemo ? "Akun demo" : user.role}</small></span>
          </div>
          <button className="logout-button" onClick={logout} aria-label="Keluar dari TempoDesk">Keluar</button>
        </div>
      </aside>

      <main className="main">
        <header className="page-header">
          <div>
            <p className="eyebrow">WORKSPACE <span>/</span> {section === "overview" ? "RINGKASAN" : section === "customers" ? "PELANGGAN" : section === "collections" ? "PENAGIHAN" : "FAKTUR"}</p>
            <h1>{section === "overview" ? "Ringkasan bisnis" : section === "customers" ? "Pelanggan" : section === "collections" ? "Penagihan" : "Faktur & piutang"}</h1>
            <p className="page-subtitle">{section === "overview" ? "Pantau posisi piutang dan prioritas penagihan." : section === "customers" ? "Kelola relasi pelanggan dan saldo piutang." : section === "collections" ? "Atur prioritas kontak dan pantau tindak lanjut pelanggan." : "Tinjau status pembayaran dan tanggal jatuh tempo."}</p>
          </div>
          <button className="ghost refresh-button" onClick={() => refresh().catch((err) => setError(err.message))}><span aria-hidden="true">↻</span> Muat ulang</button>
        </header>

        {isDemo && (
          <div className="demo-banner">
            <span className="demo-banner-icon">i</span>
            <div><b>Anda sedang berada di mode demo</b><p>Seluruh angka dan daftar di halaman ini adalah data simulasi. Tidak ada perubahan yang dikirim ke server.</p></div>
            <button onClick={logout}>Akhiri demo</button>
          </div>
        )}
        {error && <div className="error-banner" role="alert">{error}</div>}

        {selectedInvoice && (
          <div className="invoice-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedInvoice(null); }}>
            <section className="invoice-dialog" role="dialog" aria-modal="true" aria-labelledby="invoice-dialog-title">
              <header className="invoice-dialog-header">
                <div><p className="section-kicker">INVOICE WORKSPACE</p><h2 id="invoice-dialog-title">{selectedInvoice.invoice_number}</h2><p>{selectedInvoice.customer_name}</p></div>
                <button className="dialog-close" type="button" aria-label="Tutup detail faktur" onClick={() => { setSelectedInvoice(null); setInvoiceDetail(null); setFormMode(null); }}>×</button>
              </header>
              {detailLoading && <div className="dialog-loading">Memuat detail faktur…</div>}
              {detailError && <div className="error-banner" role="alert">{detailError}</div>}
              {detailSuccess && <div className="success-banner" role="status">{detailSuccess}</div>}
              {invoiceDetail && (
                <>
                  <div className="invoice-summary-grid">
                    <div><span>Total faktur</span><b>{formatIDR(invoiceDetail.invoice.total_amount)}</b></div>
                    <div><span>Sudah dibayar</span><b>{formatIDR(invoiceDetail.invoice.paid_amount)}</b></div>
                    <div><span>Sisa piutang</span><b className="balance-highlight">{formatIDR(invoiceDetail.invoice.outstanding_amount)}</b></div>
                  </div>
                  <div className="dialog-actions">
                    <button className="primary" type="button" disabled={invoiceDetail.invoice.outstanding_amount <= 0} onClick={() => { setFormMode(formMode === "payment" ? null : "payment"); setDetailError(""); setDetailSuccess(""); }}>Catat pembayaran</button>
                    <button className="ghost" type="button" onClick={() => { setFormMode(formMode === "note" ? null : "note"); setDetailError(""); setDetailSuccess(""); }}>Tambah catatan penagihan</button>
                  </div>
                  {formMode === "payment" && (
                    <form className="dialog-form" onSubmit={submitPayment}>
                      <div className="dialog-form-heading"><h3>Pencatatan pembayaran</h3><p>Sisa yang dapat dibayar: {formatIDR(invoiceDetail.invoice.outstanding_amount)}</p></div>
                      <label>Nominal pembayaran (Rp)<input type="number" inputMode="numeric" min="1" step="1" max={invoiceDetail.invoice.outstanding_amount} required value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} placeholder="Contoh: 500000" /></label>
                      <div className="dialog-form-grid">
                        <label>Tanggal pembayaran<input type="date" required value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} /></label>
                        <label>Metode pembayaran<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="cash">Tunai</option><option value="bank_transfer">Transfer bank</option><option value="qr_payment">QR Payment</option><option value="other">Lainnya</option></select></label>
                      </div>
                      <label>Referensi transaksi (opsional)<input maxLength={160} value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} placeholder="Nomor referensi / bukti transfer" /></label>
                      <label>Catatan (opsional)<textarea rows={2} maxLength={1000} value={paymentNotes} onChange={(event) => setPaymentNotes(event.target.value)} placeholder="Keterangan pembayaran" /></label>
                      <div className="dialog-form-actions"><button className="ghost" type="button" onClick={() => setFormMode(null)}>Batal</button><button className="primary" type="submit" disabled={actionBusy}>{actionBusy ? "Menyimpan…" : "Simpan pembayaran"}</button></div>
                    </form>
                  )}
                  {formMode === "note" && (
                    <form className="dialog-form" onSubmit={submitCollectionNote}>
                      <div className="dialog-form-heading"><h3>Aktivitas penagihan</h3><p>Catat hasil komunikasi dan jadwal berikutnya.</p></div>
                      <label>Hasil komunikasi<select value={collectionOutcome} onChange={(event) => setCollectionOutcome(event.target.value)}><option value="no_answer">Tidak dijawab</option><option value="promised_to_pay">Berjanji membayar</option><option value="paid_part">Membayar sebagian</option><option value="disputed">Ada sengketa</option><option value="other">Lainnya</option></select></label>
                      <label>Catatan aktivitas<textarea rows={3} minLength={2} maxLength={1200} required value={collectionNoteText} onChange={(event) => setCollectionNoteText(event.target.value)} placeholder="Tuliskan hasil komunikasi dengan pelanggan…" /></label>
                      <label>Jadwal tindak lanjut (opsional)<input type="date" value={nextFollowUpDate} onChange={(event) => setNextFollowUpDate(event.target.value)} /></label>
                      <div className="dialog-form-actions"><button className="ghost" type="button" onClick={() => setFormMode(null)}>Batal</button><button className="primary" type="submit" disabled={actionBusy}>{actionBusy ? "Menyimpan…" : "Simpan aktivitas"}</button></div>
                    </form>
                  )}
                  {invoiceDetail.items.length > 0 && <div className="dialog-history"><h3>Rincian barang / jasa</h3>{invoiceDetail.items.map((item) => <div className="dialog-line" key={item.id}><span>{item.description} × {item.quantity}</span><b>{formatIDR(item.line_total)}</b></div>)}</div>}
                  <div className="dialog-history">
                    <h3>Riwayat pembayaran <span>{invoiceDetail.payments.length}</span></h3>
                    {invoiceDetail.payments.length ? invoiceDetail.payments.map((payment) => <div className="history-item" key={payment.id}><div><b>{formatIDR(payment.amount)}</b><small>{shortDate(payment.payment_date)} · {paymentMethodLabel(payment.method)}</small>{payment.reference && <small>Ref: {payment.reference}</small>}{payment.notes && <small>{payment.notes}</small>}</div></div>) : <p className="muted">Belum ada pembayaran tercatat.</p>}
                  </div>
                  <div className="dialog-history">
                    <h3>Riwayat penagihan <span>{invoiceDetail.collectionNotes.length}</span></h3>
                    {invoiceDetail.collectionNotes.length ? invoiceDetail.collectionNotes.map((item) => <div className="history-item" key={item.id}><div><b>{collectionOutcomeLabel(item.outcome)}</b><small>{item.note}</small>{item.next_follow_up_date && <small>Tindak lanjut: {shortDate(item.next_follow_up_date)}</small>}</div></div>) : <p className="muted">Belum ada catatan penagihan.</p>}
                  </div>
                  {isDemo && <p className="readonly-note">Perubahan di sini hanya tersimpan sementara di sesi demo dan akan direset saat Anda keluar.</p>}
                </>
              )}
            </section>
          </div>
        )}

        {section === "overview" && summary && (
          <>
            <div className="metrics">
              <Metric title="Total piutang aktif" value={formatIDR(summary.totalOutstanding)} note="Saldo belum diterima" tone="blue" />
              <Metric title="Sudah jatuh tempo" value={formatIDR(summary.overdueAmount)} note={summary.overdueInvoiceCount + " faktur terlambat"} tone="red" />
              <Metric title="Jatuh tempo 7 hari" value={formatIDR(summary.dueNext7Days)} note="Perlu dijadwalkan" tone="amber" />
              <Metric title="Pelanggan aktif" value={String(summary.customerCount)} note="Dengan catatan piutang" tone="green" />
            </div>

            <div className="content-grid">
              <section className="panel aging-panel">
                <div className="panel-heading"><div><p className="section-kicker">ANALISIS PIUTANG</p><h2>Umur piutang</h2><p>Kelompok saldo berdasarkan status jatuh tempo</p></div><span className="panel-symbol">◷</span></div>
                <div className="aging-list">
                  {summary.aging.map((item) => {
                    const percentage = Math.round((item.amount / agingMax) * 100);
                    return <div className="aging-item" key={item.key}>
                      <div className="aging-label"><span>{item.label}</span><b>{formatIDR(item.amount)}</b></div>
                      <div className="aging-track"><span style={{ width: percentage + "%" }} /></div>
                    </div>;
                  })}
                </div>
              </section>
              <section className="panel attention-panel">
                <div className="panel-heading"><div><p className="section-kicker">TINDAK LANJUT</p><h2>Perlu perhatian</h2><p>Ringkasan pekerjaan penagihan</p></div><span className="panel-symbol warning-symbol">!</span></div>
                <div className="attention-stat"><strong>{summary.overdueInvoiceCount.toString().padStart(2, "0")}</strong><span>Faktur melewati jatuh tempo</span></div>
                <div className="attention-stat"><strong>{summary.openInvoiceCount.toString().padStart(2, "0")}</strong><span>Faktur belum lunas</span></div>
                <button className="text-action" onClick={() => setSection("collections")}>Buka prioritas penagihan <span aria-hidden="true">→</span></button>
              </section>
            </div>

            <section className="panel recent-panel">
              <div className="panel-heading"><div><p className="section-kicker">MONITORING</p><h2>Faktur yang perlu dipantau</h2><p>Daftar contoh faktur dengan sisa pembayaran</p></div><button className="text-action" onClick={() => setSection("invoices")}>Semua faktur <span aria-hidden="true">→</span></button></div>
              <InvoiceTable invoices={invoices.slice(0, 4)} onOpen={openInvoiceDetail} />
            </section>
          </>
        )}

        {section === "customers" && (
          <section className="panel table-panel">
            <div className="panel-heading table-heading"><div><p className="section-kicker">DATABASE PELANGGAN</p><h2>Daftar pelanggan</h2><p>{customers.length} pelanggan terdaftar di workspace</p></div><span className="count-chip">{customers.length} pelanggan</span></div>
            {isDemo ? (
              <div className="readonly-note">Mode demo hanya-baca. Penambahan atau perubahan data dinonaktifkan.</div>
            ) : (
              <form className="inline-form" onSubmit={addCustomer}>
                <input aria-label="Nama pelanggan" placeholder="Nama pelanggan" required value={customerName} onChange={(event) => setCustomerName(event.target.value)} />
                <input aria-label="Nomor WhatsApp pelanggan" placeholder="Nomor WhatsApp (opsional)" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} />
                <button className="primary" type="submit">Tambah pelanggan</button>
              </form>
            )}
            <div className="table-toolbar"><span>Daftar akun pelanggan</span><input className="search-input" aria-label="Cari pelanggan" placeholder="Cari nama atau nomor…" value={customerQuery} onChange={(event) => setCustomerQuery(event.target.value)} /></div>
            <CustomerTable customers={filteredCustomers} />
          </section>
        )}

        {section === "collections" && (
          <section className="panel table-panel">
            <div className="panel-heading table-heading">
              <div><p className="section-kicker">COLLECTION WORKSPACE</p><h2>Prioritas penagihan</h2><p>Daftar faktur terbuka yang perlu dipantau dan ditindaklanjuti</p></div>
              <span className="count-chip">{receivables.length} piutang aktif</span>
            </div>
            <div className="collection-metrics">
              <div><span>Total sisa piutang</span><b>{formatIDR(receivableBalance)}</b></div>
              <div><span>Faktur terlambat</span><b className="collection-overdue">{overdueReceivableCount}</b></div>
              <div><span>Jadwal tindak lanjut</span><b>{receivables.filter((item) => Boolean(item.next_follow_up_date)).length}</b></div>
            </div>
            {isDemo && <div className="readonly-note">Data simulasi hanya untuk eksplorasi. Kontak WhatsApp pada mode demo dinonaktifkan.</div>}
            <div className="collection-toolbar">
              <input className="search-input" aria-label="Cari faktur atau pelanggan" placeholder="Cari nomor faktur atau pelanggan…" value={collectionQuery} onChange={(event) => setCollectionQuery(event.target.value)} />
              <div className="filter-segment" role="group" aria-label="Filter penagihan">
                <button className={collectionFilter === "all" ? "active" : ""} onClick={() => setCollectionFilter("all")}>Semua</button>
                <button className={collectionFilter === "overdue" ? "active" : ""} onClick={() => setCollectionFilter("overdue")}>Terlambat</button>
                <button className={collectionFilter === "followup" ? "active" : ""} onClick={() => setCollectionFilter("followup")}>Ada jadwal</button>
              </div>
            </div>
            <CollectionTable receivables={filteredReceivables} isDemo={isDemo} onOpen={(item) => openInvoiceDetail({ id: item.invoice_id, invoice_number: item.invoice_number, due_date: item.due_date, customer_name: item.customer_name, total_amount: item.total_amount, paid_amount: item.paid_amount, outstanding_amount: item.outstanding_amount, payment_status: item.outstanding_amount <= 0 ? "paid" : item.paid_amount > 0 ? "partial" : item.days_overdue > 0 ? "overdue" : "unpaid" })} />
          </section>
        )}

        {section === "invoices" && (
          <section className="panel table-panel">
            <div className="panel-heading table-heading"><div><p className="section-kicker">MONITORING PEMBAYARAN</p><h2>Faktur & piutang</h2><p>Periksa nilai faktur, pembayaran, dan saldo tersisa</p></div><span className="count-chip">{invoices.length} faktur</span></div>
            {isDemo && <div className="readonly-note">Data simulasi. Status dan nominal tidak merepresentasikan transaksi nyata.</div>}
            <InvoiceTable invoices={invoices} onOpen={openInvoiceDetail} />
          </section>
        )}

        <footer className="app-footer"><span>TempoDesk v{APP_VERSION}</span><span>{isDemo ? "DEMO ENVIRONMENT · DATA SIMULASI" : "DATA WORKSPACE · TERISOLASI PER ORGANISASI"}</span></footer>
      </main>
    </div>
  );
}

function Metric({ title, value, note, tone }: { title: string; value: string; note: string; tone: "blue" | "red" | "amber" | "green" }) {
  return <section className="metric"><span className={"metric-icon " + tone} aria-hidden="true" /><span className="metric-title">{title}</span><strong>{value}</strong><small>{note}</small></section>;
}

function CustomerTable({ customers }: { customers: Customer[] }) {
  return <div className="table-wrap"><table><thead><tr><th>Pelanggan</th><th>Nomor kontak</th><th>Faktur terbuka</th><th className="numeric">Sisa piutang</th></tr></thead><tbody>
    {customers.length ? customers.map((customer) => <tr key={customer.id}><td><b className="table-primary">{customer.name}</b></td><td>{customer.phone || "—"}</td><td>{customer.invoice_count}</td><td className="numeric amount-cell">{formatIDR(customer.outstanding_amount)}</td></tr>) : <tr><td colSpan={4} className="empty">Pelanggan tidak ditemukan.</td></tr>}
  </tbody></table></div>;
}

function InvoiceTable({ invoices, onOpen }: { invoices: Invoice[]; onOpen: (invoice: Invoice) => void }) {
  return <div className="table-wrap"><table><thead><tr><th>Nomor faktur</th><th>Pelanggan</th><th>Jatuh tempo</th><th>Status</th><th className="numeric">Total faktur</th><th className="numeric">Sisa piutang</th><th>Tindakan</th></tr></thead><tbody>
    {invoices.length ? invoices.map((invoice) => <tr key={invoice.id}><td><b className="table-primary">{invoice.invoice_number}</b></td><td>{invoice.customer_name}</td><td>{shortDate(invoice.due_date)}</td><td><span className={"status-tag " + statusTone(invoice.payment_status)}>{statusLabel(invoice.payment_status)}</span></td><td className="numeric">{formatIDR(invoice.total_amount)}</td><td className="numeric amount-cell">{formatIDR(invoice.outstanding_amount)}</td><td><button className="table-action" type="button" onClick={() => onOpen(invoice)}>Detail</button></td></tr>) : <tr><td colSpan={7} className="empty">Belum ada faktur.</td></tr>}
  </tbody></table></div>;
}

function CollectionTable({ receivables, isDemo, onOpen }: { receivables: Receivable[]; isDemo: boolean; onOpen: (item: Receivable) => void }) {
  return <div className="table-wrap"><table className="collection-table"><thead><tr><th>Pelanggan / Faktur</th><th>Jatuh tempo</th><th>Keterlambatan</th><th>Aktivitas terakhir</th><th className="numeric">Sisa piutang</th><th>Tindakan</th></tr></thead><tbody>
    {receivables.length ? receivables.map((item) => {
      const phone = (item.customer_phone || "").replace(/\D/g, "");
      const normalizedPhone = phone.startsWith("0") ? "62" + phone.slice(1) : phone.startsWith("62") ? phone : "62" + phone;
      const message = "Halo " + item.customer_name + ", kami ingin mengingatkan mengenai faktur " + item.invoice_number + " dengan sisa pembayaran " + formatIDR(item.outstanding_amount) + ". Mohon konfirmasi rencana pembayarannya. Terima kasih.";
      const whatsappUrl = "https://wa.me/" + normalizedPhone + "?text=" + encodeURIComponent(message);
      return <tr key={item.invoice_id}>
        <td><b className="table-primary">{item.customer_name}</b><small className="table-secondary">{item.invoice_number}</small></td>
        <td>{shortDate(item.due_date)}</td>
        <td>{item.days_overdue > 0 ? <span className="status-tag late">{item.days_overdue} hari</span> : <span className="status-tag pending">Belum terlambat</span>}</td>
        <td><span className="activity-note">{item.last_note || "Belum ada catatan"}</span><small className="table-secondary">{item.next_follow_up_date ? "Tindak lanjut: " + shortDate(item.next_follow_up_date) : "Belum dijadwalkan"}</small></td>
        <td className="numeric amount-cell">{formatIDR(item.outstanding_amount)}</td>
        <td><div className="collection-actions"><button className="table-action" type="button" onClick={() => onOpen(item)}>Detail</button>{!isDemo && phone.length >= 8 ? <a className="whatsapp-link" href={whatsappUrl} target="_blank" rel="noreferrer">WhatsApp ↗</a> : <span className="muted-action">{isDemo ? "Demo" : "Kontak kosong"}</span>}</div></td>
      </tr>;
    }) : <tr><td colSpan={6} className="empty">Tidak ada piutang yang sesuai filter.</td></tr>}
  </tbody></table></div>;
}

function localDateISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function paymentMethodLabel(method: string) {
  const labels: Record<string, string> = { cash: "Tunai", bank_transfer: "Transfer bank", qr_payment: "QR Payment", other: "Lainnya" };
  return labels[method] || method;
}

function collectionOutcomeLabel(outcome: string | null) {
  const labels: Record<string, string> = { no_answer: "Tidak dijawab", promised_to_pay: "Berjanji membayar", paid_part: "Membayar sebagian", disputed: "Ada sengketa", other: "Lainnya" };
  return outcome ? labels[outcome] || outcome : "Aktivitas penagihan";
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    paid: "Lunas",
    partial: "Sebagian",
    overdue: "Terlambat",
    unpaid: "Belum lunas",
    void: "Dibatalkan"
  };
  return labels[status.toLowerCase()] || status;
}

function statusTone(status: string) {
  const normalized = status.toLowerCase();
  if (normalized === "overdue" || normalized.includes("terlambat")) return "late";
  if (normalized === "partial" || normalized.includes("sebagian")) return "partial";
  if (normalized === "paid" || normalized.includes("lunas")) return "success";
  return "pending";
}
