const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!API_URL) {
    throw new Error("Login bisnis belum tersedia: backend belum dikonfigurasi. Gunakan mode demo untuk menjelajahi aplikasi.");
  }

  const token = localStorage.getItem("tempodesk_token");
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", "Bearer " + token);

  let response: Response;
  try {
    response = await fetch(API_URL + path, { ...options, headers });
  } catch {
    throw new Error("Tidak dapat terhubung ke server TempoDesk. Periksa konfigurasi backend atau gunakan mode demo.");
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) localStorage.removeItem("tempodesk_token");
    throw new Error(payload.error || "Permintaan gagal. Periksa koneksi lalu coba lagi.");
  }
  return payload as T;
}

export function formatIDR(amount: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount || 0);
}

export function shortDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(value.slice(0, 10) + "T00:00:00"));
}
