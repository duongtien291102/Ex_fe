import { useCallback, useEffect, useRef, useState } from 'react';
import { Cloud, Download, FileSpreadsheet, FileText, Image as ImageIcon, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { api, formatDateTime } from '../api/client';
import type { AttachmentItem } from '../types';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileIcon(contentType: string, name: string) {
  if (contentType.startsWith('image/')) return <ImageIcon size={16} color="var(--brand)" />;
  if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
    return <FileSpreadsheet size={16} color="#047857" />;
  }
  return <FileText size={16} color="var(--ink-secondary)" />;
}

const SOURCE_LABELS: Record<string, string> = {
  schematic: 'Sơ đồ nguyên lý',
  document: 'Ảnh giấy tờ',
  excel_template: 'Excel mẫu',
  catalog_excel: 'Bảng kê giá',
  other: 'Khác',
};

export function AttachmentsManager() {
  const [items, setItems] = useState<AttachmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [sourceType, setSourceType] = useState('document');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listAttachments();
      setItems(data);
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Không tải được danh sách file.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setNotice(null);
    let ok = 0;
    try {
      for (const file of Array.from(files)) {
        await api.uploadAttachment(file, sourceType);
        ok += 1;
      }
      setNotice({ type: 'success', text: `Đã lưu ${ok} file lên Cloudflare R2 (không tốn dung lượng VPS).` });
      await loadItems();
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Tải file thất bại.' });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleOpen = async (item: AttachmentItem) => {
    try {
      const res = await api.getAttachmentDownloadUrl(item.id);
      window.open(res.download_url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Không tạo được link tải file.' });
    }
  };

  const handleDelete = async (item: AttachmentItem) => {
    if (!window.confirm(`Xóa file "${item.original_filename}" khỏi Cloudflare R2?`)) return;
    try {
      await api.deleteAttachment(item.id);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      setNotice({ type: 'success', text: `Đã xóa "${item.original_filename}".` });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Xóa file thất bại.' });
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Kho file gốc</h1>
          <p className="page-desc">
            Lưu trực tiếp ảnh sơ đồ, giấy tờ và file Excel mẫu trên Cloudflare R2 — không chiếm dung lượng VPS.
          </p>
        </div>
        <div className="header-actions">
          <select
            className="select"
            style={{ width: 'auto' }}
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value)}
            aria-label="Loại file"
          >
            <option value="document">Ảnh giấy tờ</option>
            <option value="schematic">Sơ đồ nguyên lý</option>
            <option value="excel_template">Excel mẫu</option>
            <option value="catalog_excel">Bảng kê giá</option>
            <option value="other">Khác</option>
          </select>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".png,.jpg,.jpeg,.webp,.pdf,.xlsx,.xls,.csv"
            style={{ display: 'none' }}
            onChange={(e) => handleUpload(e.target.files)}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? <Loader2 size={16} className="spin" /> : <UploadCloud size={16} />}
            {uploading ? 'Đang lưu...' : 'Tải file lên R2'}
          </button>
        </div>
      </div>

      {notice && <div className={`banner ${notice.type}`}>{notice.text}</div>}

      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Cloud size={17} color="var(--brand)" />
            File đã lưu ({items.length})
          </h2>
        </div>

        {loading ? (
          <div className="empty-state">
            <Loader2 size={22} className="spin" />
            <p>Đang tải danh sách file...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <Cloud size={30} color="var(--ink-muted)" />
            <h3>Chưa có file nào</h3>
            <p>Tải ảnh sơ đồ, giấy tờ chụp ngoài hoặc file Excel mẫu lên để tái sử dụng bất kỳ lúc nào.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tên file</th>
                  <th>Loại</th>
                  <th className="num">Dung lượng</th>
                  <th>Người tải</th>
                  <th>Thời gian</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 180 }}>
                        {fileIcon(item.content_type, item.original_filename)}
                        <span style={{ fontWeight: 500, wordBreak: 'break-word' }}>{item.original_filename}</span>
                      </div>
                    </td>
                    <td>
                      <span className="stat-chip">{SOURCE_LABELS[item.source_type] || item.source_type}</span>
                    </td>
                    <td className="num">{formatFileSize(item.size_bytes)}</td>
                    <td>{item.uploaded_by || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--ink-muted)', fontSize: 12.5 }}>
                      {formatDateTime(item.created_at)}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginRight: 6 }}
                        onClick={() => handleOpen(item)}
                      >
                        <Download size={14} />
                        Mở / Tải
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => handleDelete(item)}
                        aria-label={`Xóa ${item.original_filename}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
