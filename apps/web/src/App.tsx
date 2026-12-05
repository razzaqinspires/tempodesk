import { useEffect, useState } from 'react';
import { api, formatIDR, shortDate } from './api';

type User = { name: string; email: string; role: string };
type Summary = { totalOutstanding: number; overdueAmount: number; dueNext7Days: number; openInvoiceCount: number; overdueInvoiceCount: number; customerCount: number; aging: { key: string; label: string; amount: number }[] };
type Customer = { id: string; name: string; phone?: string; outstanding_amount: number; invoice_count: number };
type Invoice = { id: string; invoice_number: string; due_date: string; customer_name: string; total_amount: number; paid_amount: number; outstanding_amount: number; payment_status: string };
type AuthResult = { token: string; user: User; organization: { name: string } };

export default function App() {
 const [token,setToken]=useState(localStorage.getItem('tempodesk_token')||'');
 const [user,setUser]=useState<User|null>(null);
 const [org,setOrg]=useState('');
 const [mode,setMode]=useState<'login'|'register'>('login');
 const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
 const [fullName,setFullName]=useState(''); const [organizationName,setOrganizationName]=useState('');
 const [summary,setSummary]=useState<Summary|null>(null);
 const [customers,setCustomers]=useState<Customer[]>([]);
 const [invoices,setInvoices]=useState<Invoice[]>([]);
 const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
 const [customerName,setCustomerName]=useState(''); const [customerPhone,setCustomerPhone]=useState('');
 const [section,setSection]=useState<'overview'|'customers'|'invoices'>('overview');

 async function refresh() {
  const [s,c,i]=await Promise.all([
   api<{summary:Summary}>('/api/dashboard/summary'),
   api<{customers:Customer[]}>('/api/customers'),
   api<{invoices:Invoice[]}>('/api/invoices')
  ]);
  setSummary(s.summary);setCustomers(c.customers);setInvoices(i.invoices);
 }
 useEffect(()=>{if(token){api<{user:User;organization:{name:string}}>('/api/auth/me').then(r=>{setUser(r.user);setOrg(r.organization.name);return refresh();}).catch(e=>{setError(e.message);localStorage.removeItem('tempodesk_token');setToken('');});}},[token]);
 async function authenticate(e:React.FormEvent) {
  e.preventDefault();setBusy(true);setError('');
  try {
   const path=mode==='register'?'/api/auth/register':'/api/auth/login';
   const body=mode==='register'?{organizationName,fullName,email,password}:{email,password};
   const result=await api<AuthResult>(path,{method:'POST',body:JSON.stringify(body)});
   localStorage.setItem('tempodesk_token',result.token);setToken(result.token);setUser(result.user);setOrg(result.organization.name);
  }catch(err){setError(err instanceof Error?err.message:'Autentikasi gagal.');}finally{setBusy(false);}
 }
 async function addCustomer(e:React.FormEvent) {
  e.preventDefault();setError('');
  try{await api('/api/customers',{method:'POST',body:JSON.stringify({name:customerName,phone:customerPhone||undefined})});setCustomerName('');setCustomerPhone('');await refresh();}
  catch(err){setError(err instanceof Error?err.message:'Gagal menambahkan pelanggan.');}
 }
 function logout(){localStorage.removeItem('tempodesk_token');setToken('');setUser(null);setSummary(null);}
 if(!token||!user) return <main className="auth-shell"><section className="auth-card"><div className="brand-mark">T</div><p className="eyebrow">WORKSPACE PIUTANG DISTRIBUTOR</p><h1>TempoDesk</h1><p className="muted">Kelola faktur tempo, pembayaran, dan tindak lanjut penagihan dalam satu tempat.</p><div className="tabs"><button className={mode==='login'?'active':''} onClick={()=>setMode('login')}>Masuk</button><button className={mode==='register'?'active':''} onClick={()=>setMode('register')}>Daftar bisnis</button></div><form onSubmit={authenticate}>{mode==='register'&&<><label>Nama bisnis<input required value={organizationName} onChange={e=>setOrganizationName(e.target.value)} /></label><label>Nama lengkap<input required value={fullName} onChange={e=>setFullName(e.target.value)} /></label></>}<label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label><label>Kata sandi<input type="password" minLength={mode==='register'?10:1} required value={password} onChange={e=>setPassword(e.target.value)} /></label><button className="primary full" disabled={busy}>{busy?'Memproses…':mode==='register'?'Buat akun':'Masuk ke TempoDesk'}</button></form>{error&&<p className="error">{error}</p>}<p className="fine-print">Versi 0.1.0 · Data bisnis terisolasi per organisasi</p></section></main>;
 return <div className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark small">T</span><div><b>TempoDesk</b><small>Receivables workspace</small></div></div><div className="org-label">{org}</div><nav><button className={section==='overview'?'selected':''} onClick={()=>setSection('overview')}>▦ <span>Ringkasan</span></button><button className={section==='customers'?'selected':''} onClick={()=>setSection('customers')}>♙ <span>Pelanggan</span></button><button className={section==='invoices'?'selected':''} onClick={()=>setSection('invoices')}>▤ <span>Faktur & piutang</span></button></nav><div className="sidebar-bottom"><span>{user.name}</span><button onClick={logout}>Keluar</button></div></aside><main className="main"><header><div><p className="eyebrow">DASHBOARD / {section.toUpperCase()}</p><h1>{section==='overview'?'Ringkasan bisnis':section==='customers'?'Daftar pelanggan':'Faktur & piutang'}</h1></div><button className="ghost" onClick={()=>refresh().catch(e=>setError(e.message))}>Muat ulang ↻</button></header>{error&&<div className="error-banner">{error}</div>}{section==='overview'&&summary&&<><div className="metrics"><Metric title="Total piutang aktif" value={formatIDR(summary.totalOutstanding)} /><Metric title="Sudah jatuh tempo" value={formatIDR(summary.overdueAmount)} /><Metric title="Jatuh tempo 7 hari" value={formatIDR(summary.dueNext7Days)} /><Metric title="Pelanggan" value={String(summary.customerCount)} /></div><div className="content-grid"><section className="panel"><div className="panel-head"><div><h2>Analisis umur piutang</h2><p>Distribusi saldo berdasarkan keterlambatan</p></div></div>{summary.aging.map(a=><div className="aging-row" key={a.key}><span>{a.label}</span><b>{formatIDR(a.amount)}</b></div>)}</section><section className="panel"><h2>Perlu perhatian</h2><div className="attention"><b>{summary.overdueInvoiceCount}</b><span>faktur melewati jatuh tempo</span></div><div className="attention"><b>{summary.openInvoiceCount}</b><span>faktur belum lunas</span></div><p className="muted">Catat hasil komunikasi dan jadwalkan tindak lanjut melalui daftar faktur.</p></section></div></>}{section==='customers'&&<section className="panel"><h2>Tambah pelanggan</h2><form className="inline-form" onSubmit={addCustomer}><input placeholder="Nama pelanggan" required value={customerName} onChange={e=>setCustomerName(e.target.value)} /><input placeholder="Nomor WhatsApp (opsional)" value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)} /><button className="primary">Simpan</button></form><DataTable headers={['Pelanggan','Telepon','Faktur','Piutang']} rows={customers.map(c=>[c.name,c.phone||'—',String(c.invoice_count),formatIDR(c.outstanding_amount)])} /></section>}{section==='invoices'&&<section className="panel"><h2>Daftar faktur</h2><DataTable headers={['Nomor','Pelanggan','Jatuh tempo','Status','Total','Sisa piutang']} rows={invoices.map(i=>[i.invoice_number,i.customer_name,shortDate(i.due_date),i.payment_status,formatIDR(i.total_amount),formatIDR(i.outstanding_amount)])} /></section>}<footer>TempoDesk 0.1.0 · Fondasi awal produk · Jangan gunakan data produksi sebelum audit keamanan.</footer></main></div>;
}
function Metric({title,value}:{title:string;value:string}){return <section className="metric"><span>{title}</span><strong>{value}</strong></section>}
function DataTable({headers,rows}:{headers:string[];rows:string[][]}){return <div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.length?rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>):<tr><td colSpan={headers.length} className="empty">Belum ada data.</td></tr>}</tbody></table></div>}
