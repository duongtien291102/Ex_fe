import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Layers,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { api, formatVnd } from '../api/client';
import type { ExcelSheetInfo, PriceItem, PriceItemPayload, UserInfo } from '../types';

interface CatalogManagerProps {
  items: PriceItem[];
  currentUser: UserInfo;
  onRefresh: () => void;
}

const EMPTY_FORM: PriceItemPayload = {
  code: '',
  name: '',
  spec: '',
  brand: '',
  category: 'Thiết bị đóng cắt',
  unit: 'Cái',
  unit_price: 0,
  aliases: '',
};

export function CatalogManager({ items, currentUser, onRefresh }: CatalogManagerProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PriceItemPayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Multi-sheet import picker state
  const [pendingExcelFile, setPendingExcelFile] = useState<File | null>(null);
  const [detectedSheets, setDetectedSheets] = useState<ExcelSheetInfo[]>([]);
  const [selectedSheets, setSelectedSheets] = useState<string[]>([]);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const isAdmin = currentUser.role === 'admin';

  const categories = useMemo(() => {
    const unique = new Set(items.map((it) => it.category).filter(Boolean));
    return Array.from(unique).sort();
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (categoryFilter && it.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        it.code.toLowerCase().includes(q) ||
        it.name.toLowerCase().includes(q) ||
        it.spec.toLowerCase().includes(q) ||
        it.brand.toLowerCase().includes(q) ||
        it.aliases.toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (item: PriceItem) => {
    setEditingId(item.id);
    setForm({
      code: item.code,
      name: item.name,
      spec: item.spec,
      brand: item.brand,
      category: item.category,
      unit: item.unit,
      unit_price: item.unit_price,
      aliases: item.aliases,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editingId) {
        await api.updateCatalogItem(editingId, form);
        setNotice({ type: 'success', text: `Đã cập nhật vật tư ${form.code}.` });
      } else {
        await api.createCatalogItem(form);
        setNotice({ type: 'success', text: `Đã thêm mới vật tư ${form.code}.` });
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi lưu vật tư.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: PriceItem) => {
    if (!window.confirm(`Xóa "${item.name}" (${item.code}) khỏi bảng kê giá?`)) return;
    try {
      await api.deleteCatalogItem(item.id);
      setNotice({ type: 'success', text: `Đã xóa ${item.code}.` });
      onRefresh();
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi xóa vật tư.' });
    }
  };

  const handleChooseImportFile = async (file: File | null) => {
    if (!file) return;
    setImporting(true);
    setNotice(null);
    try {
      const inspected = await api.inspectExcelSheets(file);
      if (inspected.sheets.length <= 1) {
        const res = await api.importCatalogExcel(file);
        setNotice({
          type: 'success',
          text: `Import thành công (${res.processed_sheets.join(', ')}): +${res.created} mã mới, ~${res.updated} mã cập nhật.`,
        });
        onRefresh();
      } else {
        // File nhiều sheet -> mở modal cho khách chọn từng sheet hoặc toàn bộ sheet!
        setPendingExcelFile(file);
        setDetectedSheets(inspected.sheets);
        setSelectedSheets(inspected.sheets.map((s) => s.name));
      }
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi đọc file Excel.' });
    } finally {
      setImporting(false);
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const handleConfirmMultiSheetImport = async () => {
    if (!pendingExcelFile || selectedSheets.length === 0) return;
    setImporting(true);
    setNotice(null);
    try {
      const res = await api.importCatalogExcel(pendingExcelFile, selectedSheets);
      setNotice({
        type: 'success',
        text: `Import ${res.processed_sheets.length} sheet (${res.processed_sheets.join(', ')}): thêm mới ${res.created} mã, cập nhật ${res.updated} mã.`,
      });
      setPendingExcelFile(null);
      setDetectedSheets([]);
      onRefresh();
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi import file Excel.' });
    } finally {
      setImporting(false);
    }
  };

  const toggleSheetSelection = (name: string) => {
    setSelectedSheets((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Kho bảng kê giá sẵn</h1>
          <p className="page-desc">
            Cập nhật đơn giá vật tư tại đây hoặc import file Excel nhiều sheet để AI tự động tra và điền giá.
          </p>
        </div>
        <div className="header-actions">
          <button
            id="btn-download-template"
            type="button"
            className="btn btn-secondary"
            onClick={() => api.downloadCatalogTemplate()}
          >
            <Download size={15} />
            Tải Excel mẫu (nhiều sheet)
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept=".xlsx,.xlsm"
            style={{ display: 'none' }}
            onChange={(e) => handleChooseImportFile(e.target.files?.[0] || null)}
          />
          <button
            id="btn-import-catalog"
            type="button"
            className="btn btn-secondary"
            disabled={importing}
            onClick={() => importInputRef.current?.click()}
          >
            {importing ? <Loader2 size={15} className="spin" /> : <Upload size={15} />}
            Import Excel (.xlsx)
          </button>

          <button id="btn-new-catalog-item" type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={15} />
            Thêm vật tư
          </button>
        </div>
      </div>

      {notice && (
        <div className={`banner ${notice.type}`}>
          {notice.type === 'success' ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="panel">
        <div className="panel-header">
          <div style={{ display: 'flex', gap: 10, flex: 1, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 220, maxWidth: 380 }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: 11, color: 'var(--ink-muted)' }}
              />
              <input
                id="catalog-search"
                className="input"
                style={{ paddingLeft: 32 }}
                placeholder="Tìm theo mã, tên thiết bị, thông số, hãng..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              id="catalog-category-filter"
              className="select"
              style={{ width: 210 }}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">Tất cả danh mục ({items.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
            Hiển thị <strong>{filtered.length}</strong> / {items.length} vật tư
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã vật tư</th>
                <th>Tên thiết bị</th>
                <th>Thông số</th>
                <th>Hãng</th>
                <th>Danh mục</th>
                <th>ĐVT</th>
                <th className="num">Đơn giá (VNĐ)</th>
                <th style={{ width: 92, textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      <h3>Không tìm thấy vật tư phù hợp</h3>
                      <p>Thử xóa bộ lọc tìm kiếm hoặc import thêm bảng giá từ file Excel.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="mono" style={{ fontWeight: 600, color: 'var(--brand)' }}>
                      {item.code}
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{item.name}</div>
                      {item.aliases && (
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          Từ khóa: {item.aliases}
                        </div>
                      )}
                    </td>
                    <td>{item.spec || '-'}</td>
                    <td>{item.brand || '-'}</td>
                    <td>{item.category}</td>
                    <td>{item.unit}</td>
                    <td className="num" style={{ fontWeight: 600 }}>
                      {formatVnd(item.unit_price)}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEdit(item)}
                        title="Sửa đơn giá"
                      >
                        <Edit3 size={14} />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => handleDelete(item)}
                          title="Xóa (Admin tổng)"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal chọn nhiều Sheet khi Import Excel bảng giá */}
      {pendingExcelFile && (
        <div className="modal-backdrop" onClick={() => setPendingExcelFile(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h2 className="panel-title">
                <Layers size={16} />
                Chọn các Sheet cần import ({detectedSheets.length} sheet)
              </h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPendingExcelFile(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="panel-body">
              <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-muted)' }}>
                File <strong>{pendingExcelFile.name}</strong> có nhiều sheet. Hãy tick chọn các sheet chứa bảng giá vật tư bạn muốn nạp vào kho:
              </p>

              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedSheets(detectedSheets.map((s) => s.name))}
                >
                  Chọn tất cả
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedSheets([])}>
                  Bỏ chọn hết
                </button>
              </div>

              <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                {detectedSheets.map((s) => (
                  <label key={s.name} className="sheet-check-item">
                    <input
                      type="checkbox"
                      checked={selectedSheets.includes(s.name)}
                      onChange={() => toggleSheetSelection(s.name)}
                      style={{ marginTop: 3 }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                        {s.name}{' '}
                        <span className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          ({s.row_count} dòng)
                        </span>
                      </div>
                      {s.preview_headers.length > 0 && (
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                          Cột: {s.preview_headers.join(' · ')}
                        </div>
                      )}
                    </div>
                  </label>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setPendingExcelFile(null)}>
                  Hủy
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={selectedSheets.length === 0 || importing}
                  onClick={handleConfirmMultiSheetImport}
                >
                  {importing ? <Loader2 size={15} className="spin" /> : <Upload size={15} />}
                  Import {selectedSheets.length} sheet đã chọn
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal thêm/sửa 1 vật tư */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h2 className="panel-title">{editingId ? 'Cập nhật vật tư & đơn giá' : 'Thêm vật tư vào bảng giá'}</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form className="panel-body" onSubmit={handleSubmit}>
              <div className="form-grid-2">
                <div>
                  <label className="field-label">Mã vật tư *</label>
                  <input
                    className="input mono"
                    required
                    value={form.code}
                    placeholder="VD: SCH-MCCB-3P100"
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Danh mục</label>
                  <input
                    className="input"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="field-label">Tên thiết bị *</label>
                  <input
                    className="input"
                    required
                    value={form.name}
                    placeholder="VD: MCCB 3P 100A 25kA"
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Thông số kỹ thuật</label>
                  <input
                    className="input"
                    value={form.spec}
                    placeholder="3P 100A 25kA"
                    onChange={(e) => setForm({ ...form, spec: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Hãng sản xuất</label>
                  <input
                    className="input"
                    value={form.brand}
                    placeholder="Schneider, LS, ABB..."
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Đơn vị tính</label>
                  <input
                    className="input"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Đơn giá (VNĐ) *</label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    required
                    className="input mono"
                    value={form.unit_price}
                    onChange={(e) => setForm({ ...form, unit_price: Number(e.target.value) })}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="field-label">Từ khóa viết tắt (giúp AI khớp chính xác hơn)</label>
                  <input
                    className="input"
                    value={form.aliases}
                    placeholder="VD: cb khoi 100a, aptomat 3p 100a"
                    onChange={(e) => setForm({ ...form, aliases: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <Loader2 size={15} className="spin" /> : null}
                  {editingId ? 'Lưu thay đổi' : 'Thêm vào kho giá'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
