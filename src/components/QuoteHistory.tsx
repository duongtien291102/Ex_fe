import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  FileImage,
  Layers,
  MessageSquareText,
  Trash2,
} from 'lucide-react';
import { api, formatDateTime, formatVnd } from '../api/client';
import type { QuoteDetail, QuoteListItem, ReviewStatus, UserInfo } from '../types';

interface QuoteHistoryProps {
  quotes: QuoteListItem[];
  currentUser: UserInfo;
  onOpenQuote: (detail: QuoteDetail) => void;
  onRefresh: () => void;
}

const REVIEW_LABEL: Record<string, string> = {
  draft: 'Chờ kiểm tra',
  approved: 'Đã duyệt khóa',
  needs_fix: 'Yêu cầu sửa lại',
};

export function QuoteHistory({ quotes, currentUser, onOpenQuote, onRefresh }: QuoteHistoryProps) {
  const isAdmin = currentUser.role === 'admin';

  const handleOpen = async (id: number) => {
    const detail = await api.getQuoteDetail(id);
    onOpenQuote(detail);
  };

  const handleDelete = async (q: QuoteListItem) => {
    if (!window.confirm(`Xóa bảng báo giá ${q.quote_code}?`)) return;
    await api.deleteQuote(q.id);
    onRefresh();
  };

  const handleQuickReview = async (q: QuoteListItem, status: ReviewStatus) => {
    let note = q.review_note || '';
    if (status === 'needs_fix') {
      const prompted = window.prompt('Nhập ghi chú lỗi cần sửa cho nhân viên:', note);
      if (prompted === null) return;
      note = prompted;
    }
    await api.reviewQuote(q.id, status, note);
    onRefresh();
  };

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isAdmin ? 'Kiểm soát toàn bộ báo giá' : 'Lịch sử báo giá của tôi'}</h1>
          <p className="page-desc">
            {isAdmin
              ? 'Admin tổng xem được tất cả báo giá của mọi nhân viên, mở sửa trực tiếp nếu nhập sai và phê duyệt khóa sổ.'
              : 'Xem lại các bảng báo giá đã lập, mở chỉnh sửa hoặc xuất lại file Excel nhiều sheet.'}
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã báo giá</th>
                <th>Tiêu đề &amp; Khách hàng</th>
                {isAdmin && <th>Người lập</th>}
                <th>Nguồn &amp; Sheet</th>
                <th>Trạng thái</th>
                <th className="num">Tổng tiền (VNĐ)</th>
                <th>Cập nhật</th>
                <th style={{ width: isAdmin ? 240 : 170, textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {quotes.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7}>
                    <div className="empty-state">
                      <h3>Chưa có bảng báo giá nào được lưu</h3>
                      <p>Hãy bóc tách tin nhắn, sơ đồ nguyên lý hoặc ảnh chụp giấy tờ rồi bấm "Lưu báo giá".</p>
                    </div>
                  </td>
                </tr>
              ) : (
                quotes.map((q) => (
                  <tr key={q.id}>
                    <td className="mono" style={{ fontWeight: 600, color: 'var(--brand)' }}>
                      {q.quote_code}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{q.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {q.customer_name || 'Khách lẻ'} ({q.item_count} dòng)
                      </div>
                      {q.review_note && (
                        <div style={{ fontSize: 11.5, color: 'var(--suggested-ink)', marginTop: 2 }}>
                          Ghi chú Admin: {q.review_note}
                        </div>
                      )}
                    </td>
                    {isAdmin && <td style={{ fontSize: 12.5 }}>{q.created_by_name || '-'}</td>}
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                        <span className="stat-chip">
                          {q.source_type === 'schematic' ? (
                            <>
                              <FileImage size={12} /> Sơ đồ
                            </>
                          ) : q.source_type === 'document' ? (
                            <>
                              <Camera size={12} /> Giấy tờ chụp
                            </>
                          ) : (
                            <>
                              <MessageSquareText size={12} /> Tin nhắn
                            </>
                          )}
                        </span>
                        <span style={{ fontSize: 11.5, color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Layers size={12} /> {q.sheet_count} sheet
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`review-pill ${q.review_status}`}>
                        {REVIEW_LABEL[q.review_status] || q.review_status}
                      </span>
                    </td>
                    <td className="num" style={{ fontWeight: 700 }}>
                      {formatVnd(q.total_amount)}
                    </td>
                    <td style={{ color: 'var(--ink-muted)', fontSize: 12 }}>{formatDateTime(q.updated_at)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleOpen(q.id)}
                        title={isAdmin ? 'Mở sửa / kiểm soát trực tiếp' : 'Mở xem hoặc sửa lại'}
                      >
                        <ExternalLink size={14} />
                        {isAdmin ? 'Sửa' : 'Mở'}
                      </button>
                      {isAdmin && q.review_status !== 'approved' && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--exact-ink)' }}
                          onClick={() => handleQuickReview(q, 'approved')}
                          title="Duyệt & khóa báo giá"
                        >
                          <CheckCircle2 size={14} />
                        </button>
                      )}
                      {isAdmin && q.review_status !== 'needs_fix' && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--suggested-ink)' }}
                          onClick={() => handleQuickReview(q, 'needs_fix')}
                          title="Yêu cầu sửa lại"
                        >
                          <AlertCircle size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => api.exportSavedQuoteExcel(q.id, q.quote_code)}
                        title="Tải file Excel"
                      >
                        <Download size={14} />
                      </button>
                      {(isAdmin || q.review_status !== 'approved') && (
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => handleDelete(q)}
                          title="Xóa báo giá"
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
    </section>
  );
}
