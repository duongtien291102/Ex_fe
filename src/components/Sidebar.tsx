import { Cloud, Database, FileSpreadsheet, History, LogOut, ShieldCheck, Zap } from 'lucide-react';
import type { HealthStatus, UserInfo } from '../types';

export type ActiveTab = 'workspace' | 'catalog' | 'history' | 'attachments' | 'admin';

interface SidebarProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  catalogCount: number;
  historyCount: number;
  health: HealthStatus | null;
  backendError: boolean;
  currentUser: UserInfo;
  onLogout: () => void;
}

export function Sidebar({
  activeTab,
  onChangeTab,
  catalogCount,
  historyCount,
  health,
  backendError,
  currentUser,
  onLogout,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand-header">
        <div className="brand-mark">
          <Zap size={19} strokeWidth={2.3} />
        </div>
        <div>
          <div className="brand-title">BáoGiá AI</div>
          <div className="brand-sub">Gemini · Excel nhiều sheet</div>
        </div>
      </div>

      <nav className="nav-list" aria-label="Điều hướng chính">
        <button
          id="nav-workspace"
          type="button"
          className={`nav-btn ${activeTab === 'workspace' ? 'active' : ''}`}
          onClick={() => onChangeTab('workspace')}
        >
          <FileSpreadsheet size={17} />
          <span>Tạo báo giá / Nhập Excel</span>
        </button>

        <button
          id="nav-catalog"
          type="button"
          className={`nav-btn ${activeTab === 'catalog' ? 'active' : ''}`}
          onClick={() => onChangeTab('catalog')}
        >
          <Database size={17} />
          <span>Kho bảng kê giá</span>
          <span className="nav-badge">{catalogCount}</span>
        </button>

        <button
          id="nav-history"
          type="button"
          className={`nav-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => onChangeTab('history')}
        >
          <History size={17} />
          <span>{currentUser.role === 'admin' ? 'Kiểm soát báo giá' : 'Lịch sử báo giá'}</span>
          <span className="nav-badge">{historyCount}</span>
        </button>

        <button
          id="nav-attachments"
          type="button"
          className={`nav-btn ${activeTab === 'attachments' ? 'active' : ''}`}
          onClick={() => onChangeTab('attachments')}
        >
          <Cloud size={17} />
          <span>Kho file gốc</span>
        </button>

        {currentUser.role === 'admin' && (
          <button
            id="nav-admin"
            type="button"
            className={`nav-btn ${activeTab === 'admin' ? 'active' : ''}`}
            onClick={() => onChangeTab('admin')}
          >
            <ShieldCheck size={17} />
            <span>Quản trị Admin tổng</span>
          </button>
        )}
      </nav>

      <div style={{ marginTop: 'auto' }}>
        <div className="user-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {currentUser.full_name || currentUser.username}
              </div>
              <div style={{ marginTop: 3 }}>
                <span className={`role-badge ${currentUser.role}`}>
                  {currentUser.role === 'admin' ? 'Admin tổng' : 'Nhân viên'}
                </span>
              </div>
            </div>
            <button
              id="btn-logout"
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onLogout}
              title="Đăng xuất"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>

        <div className="sidebar-status">
          {backendError ? (
            <>
              <div className="status-row">
                <span className="status-dot offline" />
                <span>Mất kết nối Backend</span>
              </div>
              <div className="status-detail">Không kết nối được máy chủ API. Vui lòng thử lại.</div>
            </>
          ) : health?.ai_configured ? (
            <>
              <div className="status-row">
                <span className="status-dot online" />
                <span>AI sẵn sàng ({health.ai_provider.toUpperCase()})</span>
              </div>
              <div className="status-detail">Model: {health.ai_model}</div>
            </>
          ) : (
            <>
              <div className="status-row">
                <span className="status-dot fallback" />
                <span>Chờ gắn Gemini API Key</span>
              </div>
              <div className="status-detail">
                Chưa cấu hình khóa AI. Liên hệ quản trị viên để kích hoạt AI Vision.
              </div>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
