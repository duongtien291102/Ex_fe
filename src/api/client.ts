import type {
  AttachmentItem,
  AuditLogItem,
  DraftQuoteItem,
  ExcelInspectResponse,
  HealthStatus,
  LoginResponse,
  ParseResponse,
  PriceItem,
  PriceItemPayload,
  PricingConfigInfo,
  QuoteCreatePayload,
  QuoteDetail,
  QuoteListItem,
  QuoteSummaryNumbers,
  QuoteUpdatePayload,
  ReviewStatus,
  UserInfo,
  UserRole,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');
const TOKEN_KEY = 'baogia_ai_token';

let onUnauthorizedHandler: (() => void) | null = null;

export function setOnUnauthorized(handler: () => void) {
  onUnauthorizedHandler = handler;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getStoredToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const isForm = init?.body instanceof FormData;
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: authHeaders({
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...((init?.headers as Record<string, string>) || {}),
    }),
  });

  if (res.status === 401 && path !== '/api/auth/login') {
    setStoredToken(null);
    onUnauthorizedHandler?.();
  }

  if (!res.ok) {
    let message = `Lỗi máy chủ (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        message = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  getHealth(): Promise<HealthStatus> {
    return requestJson<HealthStatus>('/api/health');
  },

  // ---------- Auth & Admin ----------
  login(username: string, password: string): Promise<LoginResponse> {
    return requestJson<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  getMe(): Promise<UserInfo> {
    return requestJson<UserInfo>('/api/auth/me');
  },

  listUsers(): Promise<UserInfo[]> {
    return requestJson<UserInfo[]>('/api/auth/users');
  },

  createUser(payload: { username: string; full_name: string; password: string; role: UserRole }): Promise<UserInfo> {
    return requestJson<UserInfo>('/api/auth/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateUser(
    id: number,
    payload: { full_name?: string; role?: UserRole; is_active?: boolean; new_password?: string }
  ): Promise<UserInfo> {
    return requestJson<UserInfo>(`/api/auth/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  listAuditLogs(limit = 60): Promise<AuditLogItem[]> {
    return requestJson<AuditLogItem[]>(`/api/auth/audit-logs?limit=${limit}`);
  },

  // ---------- Catalog & Excel Inspection ----------
  listCatalog(q = '', category = ''): Promise<PriceItem[]> {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category.trim()) params.set('category', category.trim());
    const qs = params.toString();
    return requestJson<PriceItem[]>(`/api/catalog${qs ? `?${qs}` : ''}`);
  },

  createCatalogItem(payload: PriceItemPayload): Promise<PriceItem> {
    return requestJson<PriceItem>('/api/catalog', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateCatalogItem(id: number, payload: Partial<PriceItemPayload>): Promise<PriceItem> {
    return requestJson<PriceItem>(`/api/catalog/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteCatalogItem(id: number): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(`/api/catalog/${id}`, { method: 'DELETE' });
  },

  inspectExcelSheets(file: File): Promise<ExcelInspectResponse> {
    const form = new FormData();
    form.append('file', file);
    return requestJson<ExcelInspectResponse>('/api/catalog/inspect-excel', {
      method: 'POST',
      body: form,
    });
  },

  importCatalogExcel(
    file: File,
    selectedSheets?: string[]
  ): Promise<{ created: number; updated: number; total_processed: number; processed_sheets: string[] }> {
    const form = new FormData();
    form.append('file', file);
    if (selectedSheets && selectedSheets.length > 0) {
      form.append('sheets_json', JSON.stringify(selectedSheets));
    }
    return requestJson('/api/catalog/import', { method: 'POST', body: form });
  },

  async downloadCatalogTemplate(): Promise<void> {
    const res = await fetch(`${API_BASE}/api/catalog/template`, { headers: authHeaders() });
    if (!res.ok) throw new Error('Không thể tải file Excel mẫu.');
    const blob = await res.blob();
    triggerDownload(blob, 'mau-bang-ke-gia-nhieu-sheet.xlsx');
  },

  // ---------- Quotes ----------
  parseMessage(
    message: string,
    targetSheet = 'Báo giá chính',
    discountPercent = 0,
    vatPercent = 10
  ): Promise<ParseResponse> {
    return requestJson<ParseResponse>('/api/quotes/parse-message', {
      method: 'POST',
      body: JSON.stringify({
        message,
        target_sheet: targetSheet,
        discount_percent: discountPercent,
        vat_percent: vatPercent,
      }),
    });
  },

  parseSchematic(
    file: File,
    targetSheet = 'Sơ đồ nguyên lý',
    extraInstructions = '',
    discountPercent = 0,
    vatPercent = 10
  ): Promise<ParseResponse> {
    const form = new FormData();
    form.append('file', file);
    form.append('target_sheet', targetSheet);
    form.append('extra_instructions', extraInstructions);
    form.append('discount_percent', String(discountPercent));
    form.append('vat_percent', String(vatPercent));
    return requestJson<ParseResponse>('/api/quotes/parse-schematic', {
      method: 'POST',
      body: form,
    });
  },

  parseDocuments(
    files: File[],
    targetSheet = 'Giấy tờ chụp',
    extraInstructions = '',
    discountPercent = 0,
    vatPercent = 10
  ): Promise<ParseResponse> {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    form.append('target_sheet', targetSheet);
    form.append('extra_instructions', extraInstructions);
    form.append('discount_percent', String(discountPercent));
    form.append('vat_percent', String(vatPercent));
    return requestJson<ParseResponse>('/api/quotes/parse-document', {
      method: 'POST',
      body: form,
    });
  },

  saveQuote(payload: QuoteCreatePayload): Promise<QuoteDetail> {
    return requestJson<QuoteDetail>('/api/quotes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateQuote(id: number, payload: QuoteUpdatePayload): Promise<QuoteDetail> {
    return requestJson<QuoteDetail>(`/api/quotes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  reviewQuote(id: number, reviewStatus: ReviewStatus, reviewNote: string): Promise<QuoteDetail> {
    return requestJson<QuoteDetail>(`/api/quotes/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ review_status: reviewStatus, review_note: reviewNote }),
    });
  },

  listQuotes(): Promise<QuoteListItem[]> {
    return requestJson<QuoteListItem[]>('/api/quotes');
  },

  getQuoteDetail(id: number): Promise<QuoteDetail> {
    return requestJson<QuoteDetail>(`/api/quotes/${id}`);
  },

  deleteQuote(id: number): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(`/api/quotes/${id}`, { method: 'DELETE' });
  },

  async exportDraftExcel(payload: QuoteCreatePayload): Promise<void> {
    const res = await fetch(`${API_BASE}/api/quotes/export-draft`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Không thể xuất file Excel báo giá.');
    const blob = await res.blob();
    const safeTitle = (payload.customer_name || 'bao-gia').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 32);
    triggerDownload(blob, `BaoGia-${safeTitle}.xlsx`);
  },

  async fillExistingWorkbook(
    templateFile: File,
    targetSheet: string,
    writeMode: 'new_sheet' | 'append_sheet',
    payload: QuoteCreatePayload
  ): Promise<void> {
    const form = new FormData();
    form.append('template_file', templateFile);
    form.append('target_sheet', targetSheet);
    form.append('write_mode', writeMode);
    form.append('quote_payload_json', JSON.stringify(payload));
    const res = await fetch(`${API_BASE}/api/quotes/fill-workbook`, {
      method: 'POST',
      headers: authHeaders(),
      body: form,
    });
    if (!res.ok) {
      let msg = 'Không thể đổ dữ liệu vào file Excel mẫu.';
      try {
        const d = await res.json();
        if (d?.detail) msg = d.detail;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    const baseName = templateFile.name.replace(/\.xlsx?$/i, '');
    triggerDownload(blob, `${baseName}-da-dien.xlsx`);
  },

  async exportSavedQuoteExcel(id: number, quoteCode: string): Promise<void> {
    const res = await fetch(`${API_BASE}/api/quotes/${id}/export`, { headers: authHeaders() });
    if (!res.ok) throw new Error('Không thể tải file Excel báo giá.');
    const blob = await res.blob();
    triggerDownload(blob, `${quoteCode}.xlsx`);
  },

  async listAttachments(quoteId?: number): Promise<AttachmentItem[]> {
    const qs = quoteId !== undefined ? `?quote_id=${quoteId}` : '';
    return requestJson<AttachmentItem[]>(`/api/attachments${qs}`);
  },

  async uploadAttachment(file: File, sourceType = 'document', quoteId?: number): Promise<AttachmentItem> {
    const form = new FormData();
    form.append('file', file);
    form.append('source_type', sourceType);
    if (quoteId !== undefined) form.append('quote_id', String(quoteId));
    return requestJson<AttachmentItem>('/api/attachments/upload', {
      method: 'POST',
      body: form,
    });
  },

  async getAttachmentDownloadUrl(id: number): Promise<{ download_url: string; original_filename: string }> {
    return requestJson<{ download_url: string; original_filename: string }>(`/api/attachments/${id}/download-url`);
  },

  async deleteAttachment(id: number): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(`/api/attachments/${id}`, { method: 'DELETE' });
  },

  // ---------- Bao_gia_v6.0 Pricing Config & Auto Accessories ----------
  getPricingConfig(): Promise<PricingConfigInfo> {
    return requestJson<PricingConfigInfo>('/api/pricing-config');
  },

  updatePricingConfig(payload: Partial<PricingConfigInfo>): Promise<PricingConfigInfo> {
    return requestJson<PricingConfigInfo>('/api/pricing-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  seedOcCatalog(): Promise<{ created: number; updated: number; total: number }> {
    return requestJson('/api/pricing-config/seed-oc', { method: 'POST' });
  },

  autoAccessories(
    items: DraftQuoteItem[],
    discountPercent = 0,
    vatPercent = 10
  ): Promise<{ items: DraftQuoteItem[]; summary: QuoteSummaryNumbers }> {
    return requestJson('/api/quotes/auto-accessories', {
      method: 'POST',
      body: JSON.stringify({
        items,
        discount_percent: discountPercent,
        vat_percent: vatPercent,
      }),
    });
  },
};

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
