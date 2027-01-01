import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Camera,
  CheckCircle2,
  Download,
  FileImage,
  FilePlus2,
  FileSpreadsheet,
  HelpCircle,
  Layers,
  Loader2,
  MessageSquareText,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { api, formatVnd } from '../api/client';
import type {
  DraftQuoteItem,
  ExcelSheetInfo,
  MatchSuggestion,
  QuoteDetail,
  ReviewStatus,
  SourceType,
  UserInfo,
} from '../types';

interface QuoteWorkspaceProps {
  currentUser: UserInfo;
  loadedQuote: QuoteDetail | null;
  onClearLoadedQuote: () => void;
  onQuoteSaved: () => void;
  onCatalogUpdated: () => void;
}

function computeTotals(items: DraftQuoteItem[], discountPercent: number, vatPercent: number) {
  const discRate = Math.min(Math.max(discountPercent || 0, 0), 100);
  const defaultVat = Math.min(Math.max(vatPercent ?? 10, 0), 100);
  const discFactor = 1 - discRate / 100;

  let subtotal = 0;
  let vat8Raw = 0;
  let vat10Raw = 0;

  for (const it of items) {
    const line = Math.round((it.quantity || 0) * (it.unit_price || 0));
    subtotal += line;
    const rate = it.vat_rate !== undefined && it.vat_rate !== null ? Number(it.vat_rate) : defaultVat;
    const taxableLine = line * discFactor;
    if (Math.abs(rate - 8) < 0.01) {
      vat8Raw += taxableLine * 0.08;
    } else if (rate > 0) {
      vat10Raw += taxableLine * (rate / 100);
    }
  }

  const disc = Math.round(subtotal * (discRate / 100));
  const taxable = Math.max(subtotal - disc, 0);
  const vat8 = Math.round(vat8Raw);
  const vat10 = Math.round(vat10Raw);
  const vat = vat8 + vat10;
  return {
    subtotal,
    discount_amount: disc,
    vat8_amount: vat8,
    vat10_amount: vat10,
    vat_amount: vat,
    total_amount: taxable + vat,
  };
}

export function QuoteWorkspace({
  currentUser,
  loadedQuote,
  onClearLoadedQuote,
  onQuoteSaved,
  onCatalogUpdated,
}: QuoteWorkspaceProps) {
  const isAdmin = currentUser.role === 'admin';

  // Active editing quote ID (when reopening saved quote to edit/control)
  const [editingQuoteId, setEditingQuoteId] = useState<number | null>(null);
  const [editingQuoteCode, setEditingQuoteCode] = useState<string>('');
  const [reviewStatus, setReviewStatus] = useState<ReviewStatus>('draft');
  const [reviewNote, setReviewNote] = useState('');

  // 3 input workflows: message | schematic | document (chụp giấy tờ ngoài)
  const [sourceMode, setSourceMode] = useState<SourceType>('message');
  const [messageText, setMessageText] = useState('');
  const [extraInstructions, setExtraInstructions] = useState('');
  const [dragging, setDragging] = useState(false);

  // Uploaded files & preview images (supports schematic OR multiple paper document photos)
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [activePreviewIdx, setActivePreviewIdx] = useState(0);
  const [imageZoom, setImageZoom] = useState(1);

  // Multi-sheet management
  const [sheets, setSheets] = useState<string[]>(['Báo giá chính']);
  const [activeSheet, setActiveSheet] = useState<string>('Báo giá chính');
  const [appendToCurrentSheet, setAppendToCurrentSheet] = useState<boolean>(false);

  // Metadata
  const [title, setTitle] = useState('Bảng báo giá thiết bị');
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [notes, setNotes] = useState('Báo giá có hiệu lực trong vòng 15 ngày.');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [vatPercent, setVatPercent] = useState(10);

  // All items across ALL sheets
  const [items, setItems] = useState<DraftQuoteItem[]>([]);
  const [expandedRow, setExpandedRow] = useState<number | null>(null);
  const [parseNotice, setParseNotice] = useState<{ type: 'info' | 'warning' | 'success' | 'error'; text: string } | null>(
    null
  );

  // Loading flags
  const [busyParse, setBusyParse] = useState(false);
  const [busySave, setBusySave] = useState(false);
  const [busyExport, setBusyExport] = useState(false);
  const [savingCatalogIdx, setSavingCatalogIdx] = useState<number | null>(null);

  // Fill existing multi-sheet Excel modal
  const [fillModalOpen, setFillModalOpen] = useState(false);
  const [templateExcelFile, setTemplateExcelFile] = useState<File | null>(null);
  const [templateSheets, setTemplateSheets] = useState<ExcelSheetInfo[]>([]);
  const [fillWriteMode, setFillWriteMode] = useState<'new_sheet' | 'append_sheet'>('new_sheet');
  const [fillTargetSheet, setFillTargetSheet] = useState('NhapLieuAI');
  const [busyFill, setBusyFill] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const templateExcelRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!loadedQuote) return;
    setEditingQuoteId(loadedQuote.id);
    setEditingQuoteCode(loadedQuote.quote_code);
    setReviewStatus(loadedQuote.review_status);
    setReviewNote(loadedQuote.review_note || '');
    setSourceMode(loadedQuote.source_type || 'message');
    setTitle(loadedQuote.title);
    setCustomerName(loadedQuote.customer_name);
    setCustomerContact(loadedQuote.customer_contact);
    setNotes(loadedQuote.notes);
    setDiscountPercent(loadedQuote.discount_percent);
    setVatPercent(loadedQuote.vat_percent);
    if (loadedQuote.source_type === 'message') {
      setMessageText(loadedQuote.raw_input);
    }

    const loadedSheets = loadedQuote.sheets.length > 0 ? loadedQuote.sheets : ['Báo giá chính'];
    setSheets(loadedSheets);
    setActiveSheet(loadedSheets[0]);
    setItems(
      loadedQuote.items.map((it) => ({
        sheet_name: it.sheet_name || loadedSheets[0],
        price_item_id: it.price_item_id,
        item_code: it.item_code,
        raw_text: it.raw_text,
        name: it.name,
        spec: it.spec,
        brand: it.brand,
        unit: it.unit,
        quantity: it.quantity,
        unit_price: it.unit_price,
        line_total: it.line_total,
        match_status: it.match_status,
        match_score: it.match_score,
        note: it.note,
        suggestions: [],
      }))
    );
    setParseNotice({
      type: 'info',
      text: `Đang mở báo giá ${loadedQuote.quote_code} (${loadedSheets.length} sheet). ${
        isAdmin ? 'Bạn đang ở quyền Admin tổng: có thể sửa mọi sai sót và duyệt khóa báo giá.' : 'Bạn có thể chỉnh sửa và bấm Cập nhật.'
      }`,
    });
    onClearLoadedQuote();
  }, [loadedQuote, isAdmin, onClearLoadedQuote]);

  useEffect(() => {
    return () => {
      previewUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [previewUrls]);

  const activeSheetItemsWithIdx = useMemo(
    () =>
      items
        .map((item, globalIdx) => ({ item, globalIdx }))
        .filter(({ item }) => (item.sheet_name || 'Báo giá chính') === activeSheet),
    [items, activeSheet]
  );

  const sheetSummary = useMemo(
    () =>
      computeTotals(
        activeSheetItemsWithIdx.map((x) => x.item),
        discountPercent,
        vatPercent
      ),
    [activeSheetItemsWithIdx, discountPercent, vatPercent]
  );

  const grandSummary = useMemo(
    () => computeTotals(items, discountPercent, vatPercent),
    [items, discountPercent, vatPercent]
  );

  const statusCounts = useMemo(() => {
    return items.reduce(
      (acc, it) => {
        acc[it.match_status] += 1;
        return acc;
      },
      { exact: 0, suggested: 0, unmatched: 0 }
    );
  }, [items]);

  const setFilesWithPreviews = (newFiles: File[], append = false) => {
    const valid = newFiles.filter(Boolean);
    if (valid.length === 0) return;

    if (!append) {
      previewUrls.forEach((u) => URL.revokeObjectURL(u));
      const urls = valid.map((f) => (f.type.startsWith('image/') ? URL.createObjectURL(f) : ''));
      setUploadedFiles(valid);
      setPreviewUrls(urls);
      setActivePreviewIdx(0);
      setImageZoom(1);
    } else {
      const urls = valid.map((f) => (f.type.startsWith('image/') ? URL.createObjectURL(f) : ''));
      setUploadedFiles((prev) => [...prev, ...valid]);
      setPreviewUrls((prev) => [...prev, ...urls]);
    }
  };

  const mergeParsedResult = (newItems: DraftQuoteItem[], detected: string[]) => {
    const normalizedItems = newItems.map((it) => ({
      ...it,
      sheet_name: it.sheet_name || activeSheet,
    }));

    const incomingSheets =
      detected.length > 0
        ? detected
        : Array.from(new Set(normalizedItems.map((it) => it.sheet_name)));

    if (appendToCurrentSheet || items.length > 0) {
      setItems((prev) => [...prev, ...normalizedItems]);
      setSheets((prev) => {
        const merged = [...prev];
        incomingSheets.forEach((s) => {
          if (!merged.includes(s)) merged.push(s);
        });
        return merged;
      });
    } else {
      setItems(normalizedItems);
      setSheets(incomingSheets.length > 0 ? incomingSheets : ['Báo giá chính']);
    }
    if (incomingSheets.length > 0) {
      setActiveSheet(incomingSheets[0]);
    }
  };

  const handleRunExtraction = async () => {
    setBusyParse(true);
    setParseNotice(null);
    setExpandedRow(null);

    try {
      let res;
      const targetSheetName =
        appendToCurrentSheet || items.length === 0
          ? activeSheet
          : sourceMode === 'document'
            ? `Giấy tờ ${sheets.length + 1}`
            : sourceMode === 'schematic'
              ? `Sơ đồ ${sheets.length + 1}`
              : `Hạng mục ${sheets.length + 1}`;

      if (sourceMode === 'message') {
        if (!messageText.trim()) {
          setParseNotice({ type: 'error', text: 'Vui lòng dán tin nhắn hoặc danh sách số lượng của khách.' });
          return;
        }
        res = await api.parseMessage(messageText, targetSheetName, discountPercent, vatPercent);
      } else if (sourceMode === 'schematic') {
        if (uploadedFiles.length === 0) {
          setParseNotice({ type: 'error', text: 'Vui lòng chọn file sơ đồ nguyên lý (PNG, JPG, PDF).' });
          return;
        }
        res = await api.parseSchematic(
          uploadedFiles[0],
          targetSheetName,
          extraInstructions,
          discountPercent,
          vatPercent
        );
      } else {
        if (uploadedFiles.length === 0) {
          setParseNotice({ type: 'error', text: 'Vui lòng chụp hoặc chọn ít nhất 1 ảnh giấy tờ ngoài.' });
          return;
        }
        res = await api.parseDocuments(
          uploadedFiles,
          targetSheetName,
          extraInstructions,
          discountPercent,
          vatPercent
        );
      }

      mergeParsedResult(res.items, res.detected_sheets);
      setParseNotice(
        res.warning
          ? { type: 'warning', text: `${res.warning} Đã nạp ${res.items.length} dòng vào ${res.detected_sheets.length || 1} sheet.` }
          : {
              type: 'success',
              text: `Gemini (${res.provider}) đã bóc tách ${res.items.length} dòng vào sheet: ${res.detected_sheets.join(', ')}.`,
            }
      );
    } catch (err) {
      setParseNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi bóc tách dữ liệu.' });
    } finally {
      setBusyParse(false);
    }
  };

  const handleAddSheet = () => {
    const name = window.prompt('Nhập tên Sheet mới (VD: Tủ tầng 2, Phiếu giấy bổ sung):', `Sheet ${sheets.length + 1}`);
    if (!name || !name.trim()) return;
    const clean = name.trim();
    if (!sheets.includes(clean)) {
      setSheets((prev) => [...prev, clean]);
    }
    setActiveSheet(clean);
  };

  const handleRenameSheet = (oldName: string) => {
    const next = window.prompt('Đổi tên Sheet:', oldName);
    if (!next || !next.trim() || next.trim() === oldName) return;
    const clean = next.trim();
    if (sheets.includes(clean)) {
      alert('Tên sheet này đã tồn tại.');
      return;
    }
    setSheets((prev) => prev.map((s) => (s === oldName ? clean : s)));
    setItems((prev) => prev.map((it) => (it.sheet_name === oldName ? { ...it, sheet_name: clean } : it)));
    if (activeSheet === oldName) setActiveSheet(clean);
  };

  const handleDeleteSheet = (sheetName: string) => {
    if (sheets.length <= 1) return;
    if (!window.confirm(`Xóa sheet "${sheetName}" và toàn bộ các dòng bên trong?`)) return;
    const remaining = sheets.filter((s) => s !== sheetName);
    setSheets(remaining);
    setItems((prev) => prev.filter((it) => it.sheet_name !== sheetName));
    if (activeSheet === sheetName) setActiveSheet(remaining[0]);
  };

  const updateItemField = <K extends keyof DraftQuoteItem>(globalIdx: number, field: K, value: DraftQuoteItem[K]) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== globalIdx) return it;
        const next = { ...it, [field]: value };
        next.line_total = Math.round((Number(next.quantity) || 0) * (Number(next.unit_price) || 0));
        return next;
      })
    );
  };

  const applySuggestion = (globalIdx: number, sug: MatchSuggestion) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== globalIdx) return it;
        return {
          ...it,
          price_item_id: sug.price_item_id,
          item_code: sug.code,
          name: sug.name,
          spec: sug.spec || it.spec,
          brand: sug.brand || it.brand,
          unit: sug.unit || it.unit,
          unit_price: sug.unit_price,
          line_total: Math.round((it.quantity || 0) * sug.unit_price),
          match_status: 'exact',
          match_score: sug.score,
          note: '',
        };
      })
    );
    setExpandedRow(null);
  };

  const saveRowToCatalog = async (globalIdx: number) => {
    const row = items[globalIdx];
    if (!row || !row.name.trim()) return;
    setSavingCatalogIdx(globalIdx);
    try {
      const code = row.item_code.trim() || `VT-${Date.now().toString().slice(-6)}`;
      const created = await api.createCatalogItem({
        code,
        name: row.name.trim(),
        spec: row.spec.trim(),
        brand: row.brand.trim(),
        category: activeSheet || 'Thiết bị bổ sung',
        unit: row.unit.trim() || 'Cái',
        unit_price: Number(row.unit_price) || 0,
        aliases: row.raw_text.trim(),
      });
      setItems((prev) =>
        prev.map((it, i) =>
          i === globalIdx
            ? {
                ...it,
                price_item_id: created.id,
                item_code: created.code,
                match_status: 'exact',
                match_score: 100,
                note: 'Đã lưu vào kho bảng giá',
              }
            : it
        )
      );
      onCatalogUpdated();
    } catch (err) {
      setParseNotice({ type: 'error', text: err instanceof Error ? err.message : 'Không thể lưu vào kho bảng giá.' });
    } finally {
      setSavingCatalogIdx(null);
    }
  };

  const addBlankRow = () => {
    setItems((prev) => [
      ...prev,
      {
        sheet_name: activeSheet,
        price_item_id: null,
        item_code: '',
        raw_text: '',
        name: '',
        spec: '',
        brand: '',
        unit: 'Cái',
        quantity: 1,
        unit_price: 0,
        line_total: 0,
        match_status: 'unmatched',
        match_score: 0,
        note: '',
        suggestions: [],
      },
    ]);
  };

  const removeRow = (globalIdx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== globalIdx));
    if (expandedRow === globalIdx) setExpandedRow(null);
  };

  const resetNewQuote = () => {
    setEditingQuoteId(null);
    setEditingQuoteCode('');
    setReviewStatus('draft');
    setReviewNote('');
    setItems([]);
    setSheets(['Báo giá chính']);
    setActiveSheet('Báo giá chính');
    setParseNotice(null);
  };

  const buildPayload = () => ({
    title: title.trim() || 'Bảng báo giá thiết bị',
    customer_name: customerName.trim(),
    customer_contact: customerContact.trim(),
    source_type: sourceMode,
    raw_input: sourceMode === 'message' ? messageText : uploadedFiles.map((f) => f.name).join(', '),
    notes: notes.trim(),
    discount_percent: Number(discountPercent) || 0,
    vat_percent: Number(vatPercent) || 0,
    items,
  });

  const handleSaveOrUpdateQuote = async () => {
    if (items.length === 0) return;
    setBusySave(true);
    try {
      if (editingQuoteId) {
        const updated = await api.updateQuote(editingQuoteId, {
          ...buildPayload(),
          ...(isAdmin ? { review_status: reviewStatus, review_note: reviewNote } : {}),
        });
        setParseNotice({
          type: 'success',
          text: `Đã cập nhật báo giá ${updated.quote_code} (${updated.sheets.length} sheet)${
            isAdmin ? ' và ghi nhận vào nhật ký Admin.' : '.'
          }`,
        });
      } else {
        const saved = await api.saveQuote(buildPayload());
        setEditingQuoteId(saved.id);
        setEditingQuoteCode(saved.quote_code);
        setParseNotice({ type: 'success', text: `Đã lưu bảng báo giá ${saved.quote_code} (${saved.sheets.length} sheet).` });
      }
      onQuoteSaved();
    } catch (err) {
      setParseNotice({ type: 'error', text: err instanceof Error ? err.message : 'Không thể lưu báo giá.' });
    } finally {
      setBusySave(false);
    }
  };

  const handleExportExcel = async () => {
    if (items.length === 0) return;
    setBusyExport(true);
    try {
      await api.exportDraftExcel(buildPayload());
    } catch (err) {
      setParseNotice({ type: 'error', text: err instanceof Error ? err.message : 'Không thể xuất file Excel.' });
    } finally {
      setBusyExport(false);
    }
  };

  const handleSelectTemplateWorkbook = async (file: File | null) => {
    if (!file) return;
    setTemplateExcelFile(file);
    try {
      const insp = await api.inspectExcelSheets(file);
      setTemplateSheets(insp.sheets);
      if (insp.sheets.length > 0 && fillWriteMode === 'append_sheet') {
        setFillTargetSheet(insp.sheets[0].name);
      }
    } catch (err) {
      setParseNotice({ type: 'error', text: err instanceof Error ? err.message : 'Không đọc được file Excel mẫu.' });
    }
  };

  const handleFillWorkbookSubmit = async () => {
    if (!templateExcelFile || items.length === 0) return;
    setBusyFill(true);
    try {
      const sheetItemsOnly = activeSheetItemsWithIdx.map((x) => x.item);
      await api.fillExistingWorkbook(
        templateExcelFile,
        fillTargetSheet.trim() || activeSheet,
        fillWriteMode,
        {
          ...buildPayload(),
          items: sheetItemsOnly.length > 0 ? sheetItemsOnly : items,
        }
      );
      setFillModalOpen(false);
      setParseNotice({
        type: 'success',
        text: `Đã đổ dữ liệu vào file "${templateExcelFile.name}" (sheet: ${fillTargetSheet}) và giữ nguyên toàn bộ các sheet khác.`,
      });
    } catch (err) {
      setParseNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi ghi file Excel.' });
    } finally {
      setBusyFill(false);
    }
  };

  const activePreviewUrl = previewUrls[activePreviewIdx] || '';
  const showSplitPreview = sourceMode !== 'message' && Boolean(activePreviewUrl) && items.length > 0;
  const isLockedForStaff = !isAdmin && editingQuoteId !== null && reviewStatus === 'approved';

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {editingQuoteCode ? `Đang sửa báo giá ${editingQuoteCode}` : 'Lập báo giá & Nhập liệu Excel bằng Gemini'}
          </h1>
          <p className="page-desc">
            Hỗ trợ dán tin nhắn, tải sơ đồ nguyên lý, hoặc chụp ảnh giấy tờ ngoài đổ trực tiếp vào file Excel nhiều sheet.
          </p>
        </div>
        <div className="header-actions">
          {editingQuoteId && (
            <button type="button" className="btn btn-ghost" onClick={resetNewQuote}>
              <FilePlus2 size={15} />
              Tạo báo giá mới
            </button>
          )}
          <button
            id="btn-fill-existing-xlsx"
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setFillTargetSheet(activeSheet);
              setFillModalOpen(true);
            }}
          >
            <FileSpreadsheet size={15} />
            {templateExcelFile ? `Excel: ${templateExcelFile.name}` : 'Đổ vào file Excel sẵn có'}
          </button>
          <button
            id="btn-save-quote"
            type="button"
            className="btn btn-secondary"
            disabled={items.length === 0 || busySave || isLockedForStaff}
            onClick={handleSaveOrUpdateQuote}
          >
            {busySave ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
            {editingQuoteId ? 'Cập nhật báo giá' : 'Lưu báo giá'}
          </button>
          <button
            id="btn-export-excel"
            type="button"
            className="btn btn-primary"
            disabled={items.length === 0 || busyExport}
            onClick={handleExportExcel}
          >
            {busyExport ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
            Xuất Excel ({sheets.length} sheet)
          </button>
        </div>
      </div>

      {/* Admin Control Bar when editing a saved quote */}
      {isAdmin && editingQuoteId && (
        <div className="admin-control-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, color: '#92400e' }}>
            <ShieldCheck size={18} />
            <span>Kiểm soát Admin tổng ({editingQuoteCode})</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end' }}>
            <select
              className="select"
              style={{ width: 180 }}
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value as ReviewStatus)}
            >
              <option value="draft">Chờ kiểm tra</option>
              <option value="approved">Đã duyệt khóa sổ</option>
              <option value="needs_fix">Yêu cầu nhân viên sửa</option>
            </select>
            <input
              className="input"
              style={{ maxWidth: 320 }}
              placeholder="Ghi chú kiểm duyệt / lý do sửa..."
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
            />
          </div>
        </div>
      )}

      {isLockedForStaff && (
        <div className="banner warning">
          <AlertTriangle size={17} />
          <span>
            Báo giá này đã được <strong>Admin tổng</strong> duyệt khóa sổ. Bạn chỉ có thể xem hoặc xuất Excel; liên hệ Admin tổng nếu cần chỉnh sửa lại.
          </span>
        </div>
      )}

      {/* 3 Mode Switcher */}
      <div className="mode-tabs" role="tablist">
        <button
          id="tab-mode-message"
          type="button"
          role="tab"
          aria-selected={sourceMode === 'message'}
          className={`mode-tab ${sourceMode === 'message' ? 'active' : ''}`}
          onClick={() => setSourceMode('message')}
        >
          <MessageSquareText size={16} />
          1. Tin nhắn / Số lượng
        </button>
        <button
          id="tab-mode-schematic"
          type="button"
          role="tab"
          aria-selected={sourceMode === 'schematic'}
          className={`mode-tab ${sourceMode === 'schematic' ? 'active' : ''}`}
          onClick={() => setSourceMode('schematic')}
        >
          <FileImage size={16} />
          2. Sơ đồ nguyên lý
        </button>
        <button
          id="tab-mode-document"
          type="button"
          role="tab"
          aria-selected={sourceMode === 'document'}
          className={`mode-tab ${sourceMode === 'document' ? 'active' : ''}`}
          onClick={() => setSourceMode('document')}
        >
          <Camera size={16} />
          3. Chụp giấy tờ ngoài → Excel
        </button>
      </div>

      {/* Input Panel */}
      <div className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-body">
          {sourceMode === 'message' ? (
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <label className="field-label" htmlFor="message-input" style={{ margin: 0 }}>
                  Dán tin nhắn khách gửi (có thể chia nhiều sheet bằng <code>[Tên sheet]</code>)
                </label>
              </div>
              <textarea
                id="message-input"
                className="textarea"
                placeholder="VD: [Tủ tổng] 2 cái MCCB 3P 100A Schneider, 10 MCB 2P 32A..."
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
              />
            </div>
          ) : (
            <div>
              {/* File picker + Mobile rear camera capture */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.pdf"
                multiple={sourceMode === 'document'}
                style={{ display: 'none' }}
                onChange={(e) =>
                  setFilesWithPreviews(Array.from(e.target.files || []), sourceMode === 'document' && uploadedFiles.length > 0)
                }
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={(e) =>
                  setFilesWithPreviews(Array.from(e.target.files || []), sourceMode === 'document' && uploadedFiles.length > 0)
                }
              />

              <div
                id="upload-dropzone"
                className={`dropzone ${dragging ? 'dragging' : ''}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  setFilesWithPreviews(Array.from(e.dataTransfer.files || []), sourceMode === 'document' && uploadedFiles.length > 0);
                }}
              >
                <div className="dropzone-icon">
                  {sourceMode === 'document' ? <Camera size={20} /> : <Upload size={20} />}
                </div>
                <div className="dropzone-title">
                  {uploadedFiles.length > 0
                    ? `Đã chọn ${uploadedFiles.length} file: ${uploadedFiles.map((f) => f.name).join(', ')}`
                    : sourceMode === 'document'
                      ? 'Chụp ảnh giấy tờ, phiếu viết tay, bảng kê ngoài hoặc chọn nhiều ảnh cùng lúc'
                      : 'Kéo thả file sơ đồ nguyên lý vào đây hoặc bấm để chọn file'}
                </div>
                <div className="dropzone-hint">
                  {sourceMode === 'document'
                    ? 'Gemini Vision tự đọc chữ viết tay, bảng biểu trên giấy tờ (giữ cả đơn giá nếu giấy có ghi) rồi đổ vào Excel'
                    : 'Hỗ trợ ảnh rõ nét (PNG, JPG, WEBP) hoặc bản vẽ PDF xuất từ AutoCAD / EPLAN'}
                </div>
                <div
                  style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {sourceMode === 'document' && (
                    <button
                      id="btn-open-camera"
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => cameraInputRef.current?.click()}
                    >
                      <Camera size={14} />
                      Chụp trực tiếp bằng Camera
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={14} />
                    {sourceMode === 'document' ? 'Chọn ảnh / PDF từ máy' : 'Chọn file sơ đồ'}
                  </button>
                  {uploadedFiles.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        previewUrls.forEach((u) => URL.revokeObjectURL(u));
                        setUploadedFiles([]);
                        setPreviewUrls([]);
                      }}
                    >
                      Xóa file đã chọn
                    </button>
                  )}
                </div>
              </div>

              {previewUrls.some(Boolean) && (
                <div className="photo-thumbs">
                  {previewUrls.map((url, idx) =>
                    url ? (
                      <button
                        key={idx}
                        type="button"
                        className={`photo-thumb ${activePreviewIdx === idx ? 'active' : ''}`}
                        onClick={() => setActivePreviewIdx(idx)}
                        title={uploadedFiles[idx]?.name}
                      >
                        <img src={url} alt={uploadedFiles[idx]?.name || `Ảnh ${idx + 1}`} />
                      </button>
                    ) : null
                  )}
                </div>
              )}

              <div style={{ marginTop: 12 }}>
                <label className="field-label" htmlFor="extra-hint">
                  Ghi chú thêm cho Gemini (không bắt buộc)
                </label>
                <input
                  id="extra-hint"
                  className="input"
                  placeholder={
                    sourceMode === 'document'
                      ? 'VD: Mỗi trang tách thành 1 sheet riêng, giữ nguyên đơn giá ghi trên giấy...'
                      : 'VD: Ưu tiên thiết bị Schneider, bỏ qua dây dẫn...'
                  }
                  value={extraInstructions}
                  onChange={(e) => setExtraInstructions(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Action bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 14,
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            {items.length > 0 ? (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={appendToCurrentSheet}
                  onChange={(e) => setAppendToCurrentSheet(e.target.checked)}
                />
                <span>
                  Gộp thêm vào sheet đang mở (<strong>{activeSheet}</strong>) — bỏ tick để tạo sheet mới
                </span>
              </label>
            ) : (
              <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                Kết quả sẽ tự khớp với <strong>Kho bảng kê giá</strong> và gắn cờ 🟢🟡🔴 để kiểm tra nhanh.
              </span>
            )}

            <button
              id="btn-run-extract"
              type="button"
              className="btn btn-primary"
              disabled={busyParse}
              onClick={handleRunExtraction}
            >
              {busyParse ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
              {busyParse
                ? 'Gemini đang bóc tách...'
                : sourceMode === 'document'
                  ? 'Đọc giấy tờ & Nạp vào Excel'
                  : sourceMode === 'schematic'
                    ? 'Bóc tách sơ đồ & Điền giá'
                    : 'Bóc tách & Lập báo giá'}
            </button>
          </div>
        </div>
      </div>

      {parseNotice && (
        <div className={`banner ${parseNotice.type}`}>
          {parseNotice.type === 'warning' ? (
            <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
          ) : parseNotice.type === 'error' ? (
            <XCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
          ) : (
            <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
          )}
          <span>{parseNotice.text}</span>
        </div>
      )}

      {/* Workspace Output */}
      {items.length > 0 && (
        <div className={showSplitPreview ? 'split-workspace' : ''}>
          {showSplitPreview && activePreviewUrl && (
            <div className="schematic-preview-box">
              <div className="panel-header">
                <h2 className="panel-title">
                  <FileImage size={16} />
                  Đối chiếu ảnh ({activePreviewIdx + 1}/{uploadedFiles.length})
                </h2>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setImageZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                  >
                    <ZoomOut size={15} />
                  </button>
                  <span className="mono" style={{ fontSize: 12, alignSelf: 'center' }}>
                    {Math.round(imageZoom * 100)}%
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setImageZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                  >
                    <ZoomIn size={15} />
                  </button>
                </div>
              </div>
              <div className="schematic-canvas">
                <img
                  src={activePreviewUrl}
                  alt="Ảnh đối chiếu"
                  style={{ transform: `scale(${imageZoom})` }}
                />
              </div>
            </div>
          )}

          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">
                <Layers size={16} />
                Bảng dữ liệu báo giá ({sheets.length} sheet · {items.length} dòng)
              </h2>
              <div className="stat-strip">
                <span className="stat-chip exact">Chuẩn: {statusCounts.exact}</span>
                {statusCounts.suggested > 0 && (
                  <span className="stat-chip suggested">Cần rà: {statusCounts.suggested}</span>
                )}
                {statusCounts.unmatched > 0 && (
                  <span className="stat-chip unmatched">Chưa có giá: {statusCounts.unmatched}</span>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={isLockedForStaff}
                  onClick={async () => {
                    try {
                      const res = await api.autoAccessories(items, discountPercent, vatPercent);
                      setItems(res.items);
                      setParseNotice({
                        type: 'success',
                        text: 'Đã tự tính thêm Thanh nối (=SL/2.5×2, VAT 10%) và Ecu + bulong M6 (=SL_nối×6, VAT 8%).',
                      });
                    } catch (err) {
                      setParseNotice({
                        type: 'error',
                        text: err instanceof Error ? err.message : 'Không thể tự thêm phụ kiện.',
                      });
                    }
                  }}
                >
                  <Sparkles size={14} />
                  + Nối &amp; Bulong
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addBlankRow} disabled={isLockedForStaff}>
                  <Plus size={14} />
                  Thêm dòng
                </button>
              </div>
            </div>

            {/* Multi-sheet tabs bar */}
            <div className="sheet-bar">
              {sheets.map((sName) => {
                const count = items.filter((it) => (it.sheet_name || 'Báo giá chính') === sName).length;
                const active = sName === activeSheet;
                return (
                  <div key={sName} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                    <button
                      type="button"
                      className={`sheet-tab ${active ? 'active' : ''}`}
                      onClick={() => {
                        setActiveSheet(sName);
                        setExpandedRow(null);
                      }}
                      onDoubleClick={() => !isLockedForStaff && handleRenameSheet(sName)}
                      title="Nháy đúp để đổi tên sheet"
                    >
                      <span>{sName}</span>
                      <span className="count">({count})</span>
                    </button>
                    {sheets.length > 1 && !isLockedForStaff && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '4px 5px' }}
                        onClick={() => handleDeleteSheet(sName)}
                        title={`Xóa sheet ${sName}`}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
              {!isLockedForStaff && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleAddSheet}>
                  <Plus size={14} />
                  Thêm sheet
                </button>
              )}
            </div>

            <div className="panel-body" style={{ paddingBottom: 12 }}>
              <div className="meta-grid">
                <div>
                  <label className="field-label" htmlFor="quote-title">
                    Tiêu đề bảng báo giá
                  </label>
                  <input
                    id="quote-title"
                    className="input"
                    disabled={isLockedForStaff}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="quote-customer">
                    Tên khách hàng / Công ty
                  </label>
                  <input
                    id="quote-customer"
                    className="input"
                    disabled={isLockedForStaff}
                    placeholder="VD: Công ty Cơ điện Minh Anh"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="quote-contact">
                    SĐT / Zalo liên hệ
                  </label>
                  <input
                    id="quote-contact"
                    className="input"
                    disabled={isLockedForStaff}
                    placeholder="09xx xxx xxx"
                    value={customerContact}
                    onChange={(e) => setCustomerContact(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="quote-notes">
                    Ghi chú báo giá
                  </label>
                  <input
                    id="quote-notes"
                    className="input"
                    disabled={isLockedForStaff}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 42, textAlign: 'center' }}>#</th>
                    <th style={{ width: 118 }}>Khớp giá</th>
                    <th style={{ minWidth: 200 }}>Tên thiết bị / Vật tư</th>
                    <th style={{ minWidth: 140 }}>Thông số</th>
                    <th style={{ width: 105 }}>Hãng</th>
                    <th style={{ width: 68 }}>ĐVT</th>
                    <th className="num" style={{ width: 78 }}>
                      SL
                    </th>
                    <th className="num" style={{ width: 126 }}>
                      Đơn giá (VNĐ)
                    </th>
                    <th style={{ width: 76, textAlign: 'center' }}>VAT</th>
                    <th className="num" style={{ width: 136 }}>
                      Thành tiền
                    </th>
                    <th style={{ width: 44 }} />
                  </tr>
                </thead>
                <tbody>
                  {activeSheetItemsWithIdx.length === 0 ? (
                    <tr>
                      <td colSpan={11}>
                        <div className="empty-state" style={{ padding: '28px 16px' }}>
                          <p>
                            Sheet <strong>{activeSheet}</strong> chưa có dòng nào. Hãy bấm <strong>Thêm dòng</strong> hoặc chạy bóc tách ở trên.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    activeSheetItemsWithIdx.map(({ item, globalIdx }, localIdx) => {
                      const isExpanded = expandedRow === globalIdx;
                      const effectiveVat = item.vat_rate !== undefined && item.vat_rate !== null ? item.vat_rate : vatPercent;
                      return (
                        <Fragment key={globalIdx}>
                          <tr>
                            <td className="mono" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                              {localIdx + 1}
                            </td>
                            <td>
                              <button
                                type="button"
                                className={`match-pill ${item.match_status}`}
                                onClick={() => setExpandedRow(isExpanded ? null : globalIdx)}
                              >
                                {item.match_status === 'exact' ? (
                                  <>
                                    <CheckCircle2 size={13} /> Chuẩn
                                  </>
                                ) : item.match_status === 'suggested' ? (
                                  <>
                                    <HelpCircle size={13} /> Cần rà
                                  </>
                                ) : (
                                  <>
                                    <XCircle size={13} /> Chưa có
                                  </>
                                )}
                              </button>
                            </td>
                            <td>
                              <input
                                className="cell-input"
                                style={{ fontWeight: 500 }}
                                disabled={isLockedForStaff}
                                value={item.name}
                                placeholder="Tên thiết bị..."
                                onChange={(e) => updateItemField(globalIdx, 'name', e.target.value)}
                              />
                              {item.item_code && (
                                <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', paddingLeft: 8 }}>
                                  {item.item_code}
                                </div>
                              )}
                            </td>
                            <td>
                              <input
                                className="cell-input"
                                disabled={isLockedForStaff}
                                value={item.spec}
                                onChange={(e) => updateItemField(globalIdx, 'spec', e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                className="cell-input"
                                disabled={isLockedForStaff}
                                value={item.brand}
                                onChange={(e) => updateItemField(globalIdx, 'brand', e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                className="cell-input"
                                disabled={isLockedForStaff}
                                value={item.unit}
                                onChange={(e) => updateItemField(globalIdx, 'unit', e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                disabled={isLockedForStaff}
                                className="cell-input num"
                                value={item.quantity}
                                onChange={(e) => updateItemField(globalIdx, 'quantity', Number(e.target.value))}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min={0}
                                step={1000}
                                disabled={isLockedForStaff}
                                className="cell-input num"
                                value={item.unit_price}
                                onChange={(e) => updateItemField(globalIdx, 'unit_price', Number(e.target.value))}
                              />
                            </td>
                            <td>
                              <select
                                className="cell-input mono"
                                style={{ textAlign: 'center', padding: '4px 2px' }}
                                disabled={isLockedForStaff}
                                value={effectiveVat}
                                onChange={(e) => updateItemField(globalIdx, 'vat_rate', Number(e.target.value))}
                              >
                                <option value={10}>10%</option>
                                <option value={8}>8%</option>
                                <option value={0}>0%</option>
                              </select>
                            </td>
                            <td className="num" style={{ fontWeight: 600 }}>
                              {formatVnd(Math.round((item.quantity || 0) * (item.unit_price || 0)))}
                            </td>
                            <td>
                              {!isLockedForStaff && (
                                <button
                                  type="button"
                                  className="btn btn-danger-ghost btn-sm"
                                  onClick={() => removeRow(globalIdx)}
                                  title="Xóa dòng"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="suggestion-row">
                              <td colSpan={11}>
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 12,
                                    flexWrap: 'wrap',
                                  }}
                                >
                                  <div style={{ fontSize: 12.5 }}>
                                    <strong>Gốc đọc được:</strong> <span>{item.raw_text || '(Nhập thủ công)'}</span>
                                    {item.note && (
                                      <span style={{ color: 'var(--suggested-ink)', marginLeft: 10 }}>• {item.note}</span>
                                    )}
                                  </div>
                                  {item.match_status !== 'exact' && !isLockedForStaff && (
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      disabled={savingCatalogIdx === globalIdx}
                                      onClick={() => saveRowToCatalog(globalIdx)}
                                    >
                                      {savingCatalogIdx === globalIdx ? (
                                        <Loader2 size={13} className="spin" />
                                      ) : (
                                        <BookmarkPlus size={13} />
                                      )}
                                      Lưu vào Kho bảng giá
                                    </button>
                                  )}
                                </div>
                                {item.suggestions.length > 0 && !isLockedForStaff && (
                                  <div className="suggestion-list">
                                    {item.suggestions.map((sug) => (
                                      <button
                                        key={sug.price_item_id}
                                        type="button"
                                        className="suggestion-chip"
                                        onClick={() => applySuggestion(globalIdx, sug)}
                                      >
                                        <span className="mono" style={{ color: 'var(--brand)', fontWeight: 600 }}>
                                          {sug.code}
                                        </span>
                                        <span>
                                          {sug.name} ({sug.brand || sug.spec})
                                        </span>
                                        <strong className="mono">{formatVnd(sug.unit_price)}đ</strong>
                                        <span style={{ color: 'var(--ink-muted)' }}>{Math.round(sug.score)}%</span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="quote-footer">
              <div className="rate-controls">
                <div className="rate-box">
                  <label className="field-label" htmlFor="discount-rate">
                    Chiết khấu (%)
                  </label>
                  <input
                    id="discount-rate"
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    disabled={isLockedForStaff}
                    className="input mono"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  />
                </div>
                <div className="rate-box">
                  <label className="field-label" htmlFor="vat-rate">
                    VAT mặc định (%)
                  </label>
                  <input
                    id="vat-rate"
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    disabled={isLockedForStaff}
                    className="input mono"
                    value={vatPercent}
                    onChange={(e) => setVatPercent(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="totals-box">
                {sheets.length > 1 && (
                  <div className="total-line">
                    <span>Riêng sheet "{activeSheet}"</span>
                    <span className="val">{formatVnd(sheetSummary.total_amount)} đ</span>
                  </div>
                )}
                <div className="total-line">
                  <span>TỔNG GIÁ TRỊ TRƯỚC THUẾ ({sheets.length} sheet)</span>
                  <span className="val">{formatVnd(grandSummary.subtotal)} đ</span>
                </div>
                {discountPercent > 0 && (
                  <div className="total-line">
                    <span>Chiết khấu ({discountPercent}%)</span>
                    <span className="val">- {formatVnd(grandSummary.discount_amount)} đ</span>
                  </div>
                )}
                <div className="total-line">
                  <span>THUẾ GTGT 8%</span>
                  <span className="val">+ {formatVnd(grandSummary.vat8_amount)} đ</span>
                </div>
                <div className="total-line">
                  <span>THUẾ GTGT 10%</span>
                  <span className="val">+ {formatVnd(grandSummary.vat10_amount)} đ</span>
                </div>
                <div className="total-line grand">
                  <span>TỔNG GIÁ TRỊ SAU THUẾ</span>
                  <span className="val">{formatVnd(grandSummary.total_amount)} đ</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Đổ dữ liệu vào file Excel nhiều sheet có sẵn */}
      {fillModalOpen && (
        <div className="modal-backdrop" onClick={() => setFillModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h2 className="panel-title">
                <FileSpreadsheet size={16} />
                Đổ dữ liệu vào file Excel nhiều sheet có sẵn
              </h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFillModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="panel-body">
              <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-muted)' }}>
                Chọn file Excel <code>.xlsx</code> sẵn có của bạn — hệ thống sẽ ghi dữ liệu sheet <strong>{activeSheet}</strong> vào đó và giữ nguyên toàn bộ các sheet còn lại.
              </p>

              <input
                ref={templateExcelRef}
                type="file"
                accept=".xlsx,.xlsm"
                style={{ display: 'none' }}
                onChange={(e) => handleSelectTemplateWorkbook(e.target.files?.[0] || null)}
              />
              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: '100%', marginBottom: 14 }}
                onClick={() => templateExcelRef.current?.click()}
              >
                <Upload size={15} />
                {templateExcelFile ? `Đã chọn: ${templateExcelFile.name}` : 'Chọn file Excel (.xlsx) có sẵn'}
              </button>

              {templateExcelFile && (
                <>
                  <div style={{ marginBottom: 12 }}>
                    <label className="field-label">Chế độ ghi vào file Excel</label>
                    <select
                      className="select"
                      value={fillWriteMode}
                      onChange={(e) => {
                        const mode = e.target.value as 'new_sheet' | 'append_sheet';
                        setFillWriteMode(mode);
                        if (mode === 'append_sheet' && templateSheets.length > 0) {
                          setFillTargetSheet(templateSheets[0].name);
                        } else {
                          setFillTargetSheet(activeSheet);
                        }
                      }}
                    >
                      <option value="new_sheet">Tạo một Sheet mới trong file Excel này</option>
                      <option value="append_sheet">Ghi nối tiếp dòng vào cuối 1 Sheet đã có</option>
                    </select>
                  </div>

                  <div>
                    <label className="field-label">
                      {fillWriteMode === 'append_sheet' ? 'Chọn Sheet đích có sẵn trong file' : 'Tên Sheet mới sẽ tạo'}
                    </label>
                    {fillWriteMode === 'append_sheet' ? (
                      <select
                        className="select"
                        value={fillTargetSheet}
                        onChange={(e) => setFillTargetSheet(e.target.value)}
                      >
                        {templateSheets.map((s) => (
                          <option key={s.name} value={s.name}>
                            {s.name} ({s.row_count} dòng hiện có)
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className="input"
                        value={fillTargetSheet}
                        onChange={(e) => setFillTargetSheet(e.target.value)}
                      />
                    )}
                  </div>
                </>
              )}

              {items.length === 0 && (
                <div className="banner info" style={{ marginTop: 14, marginBottom: 0 }}>
                  Bạn có thể <strong>chọn sẵn file Excel và Sheet đích trước</strong>, rồi bấm <strong>Xong</strong> để tiếp tục dán tin nhắn, tải sơ đồ hoặc chụp ảnh — hệ thống sẽ nhớ file bạn đã chọn.
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setFillModalOpen(false)}>
                  {items.length === 0 && templateExcelFile ? 'Xong, quay lại nhập liệu' : 'Hủy'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!templateExcelFile || items.length === 0 || busyFill}
                  onClick={handleFillWorkbookSubmit}
                >
                  {busyFill ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
                  Ghi vào file &amp; Tải xuống
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
