import { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Shield,
  Unlock,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api, formatDateTime } from '../api/client';
import type { AuditLogItem, UserInfo, UserRole } from '../types';

interface AdminPanelProps {
  currentUser: UserInfo;
}

const ACTION_LABELS: Record<string, string> = {
  create_quote: 'Tạo báo giá',
  update_quote: 'Sửa báo giá',
  admin_override: 'Admin sửa kiểm soát',
  review_quote: 'Admin kiểm duyệt',
  delete_quote: 'Xóa báo giá',
  create_catalog: 'Thêm bảng giá',
  update_catalog: 'Sửa bảng giá',
  delete_catalog: 'Xóa bảng giá',
  import_catalog: 'Import Excel giá',
  create_user: 'Tạo tài khoản',
  update_user: 'Cập nhật tài khoản',
};

export function AdminPanel({ currentUser }: AdminPanelProps) {
  const [subTab, setSubTab] = useState<'users' | 'audit'>('users');
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('staff');
  const [saving, setSaving] = useState(false);

  const [resetUser, setResetUser] = useState<UserInfo | null>(null);
  const [resetPass, setResetPass] = useState('');

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [u, l] = await Promise.all([api.listUsers(), api.listAuditLogs(80)]);
      setUsers(u);
      setLogs(l);
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Không tải được dữ liệu quản trị.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await api.createUser({
        username: newUsername.trim(),
        full_name: newFullName.trim(),
        password: newPassword,
        role: newRole,
      });
      setCreateOpen(false);
      setNewUsername('');
      setNewFullName('');
      setNewPassword('');
      setNewRole('staff');
      setNotice({ type: 'success', text: 'Đã tạo tài khoản mới thành công.' });
      await loadAdminData();
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi tạo tài khoản.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u: UserInfo) => {
    try {
      await api.updateUser(u.id, { is_active: !u.is_active });
      setNotice({
        type: 'success',
        text: u.is_active ? `Đã khóa tài khoản ${u.username}.` : `Đã mở khóa tài khoản ${u.username}.`,
      });
      await loadAdminData();
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi cập nhật tài khoản.' });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser) return;
    setSaving(true);
    try {
      await api.updateUser(resetUser.id, { new_password: resetPass });
      setNotice({ type: 'success', text: `Đã đổi mật khẩu cho tài khoản ${resetUser.username}.` });
      setResetUser(null);
      setResetPass('');
      await loadAdminData();
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi đổi mật khẩu.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Quản trị &amp; Kiểm soát Admin tổng</h1>
          <p className="page-desc">
            Quản lý tài khoản nhân viên/khách và theo dõi nhật ký chỉnh sửa, kiểm duyệt báo giá trên toàn hệ thống.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={15} />
            Tạo tài khoản mới
          </button>
        </div>
      </div>

      {notice && (
        <div className={`banner ${notice.type}`}>
          {notice.type === 'success' ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="mode-tabs">
        <button
          type="button"
          className={`mode-tab ${subTab === 'users' ? 'active' : ''}`}
          onClick={() => setSubTab('users')}
        >
          <Users size={15} />
          Tài khoản hệ thống ({users.length})
        </button>
        <button
          type="button"
          className={`mode-tab ${subTab === 'audit' ? 'active' : ''}`}
          onClick={() => setSubTab('audit')}
        >
          <Activity size={15} />
          Nhật ký chỉnh sửa &amp; kiểm soát ({logs.length})
        </button>
      </div>

      {loading ? (
        <div className="panel">
          <div className="empty-state">
            <Loader2 size={22} className="spin" />
            <p>Đang tải dữ liệu quản trị...</p>
          </div>
        </div>
      ) : subTab === 'users' ? (
        <div className="panel">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tên đăng nhập</th>
                  <th>Họ và tên</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Ngày tạo</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {u.username}
                    </td>
                    <td>{u.full_name}</td>
                    <td>
                      <span className={`role-badge ${u.role}`}>
                        <Shield size={11} />
                        {u.role === 'admin' ? 'Admin tổng' : 'Nhân viên / Khách'}
                      </span>
                    </td>
                    <td>
                      <span className={`review-pill ${u.is_active ? 'approved' : 'needs_fix'}`}>
                        {u.is_active ? 'Đang hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td style={{ color: 'var(--ink-muted)', fontSize: 12.5 }}>{formatDateTime(u.created_at)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setResetUser(u);
                          setResetPass('');
                        }}
                      >
                        <KeyRound size={14} />
                        Đổi MK
                      </button>
                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleToggleActive(u)}
                        >
                          {u.is_active ? <Lock size={14} /> : <Unlock size={14} />}
                          {u.is_active ? 'Khóa' : 'Mở'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="panel">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Tài khoản</th>
                  <th>Hành động</th>
                  <th>Chi tiết thay đổi</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <div className="empty-state">
                        <h3>Chưa có nhật ký hoạt động nào</h3>
                      </div>
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id}>
                      <td className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {log.username}
                      </td>
                      <td>
                        <span
                          className={`stat-chip ${
                            log.action === 'admin_override' || log.action === 'review_quote'
                              ? 'suggested'
                              : log.action === 'delete_quote'
                                ? 'unmatched'
                                : 'exact'
                          }`}
                        >
                          {ACTION_LABELS[log.action] || log.action}
                        </span>
                      </td>
                      <td>{log.detail}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal tạo tài khoản */}
      {createOpen && (
        <div className="modal-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h2 className="panel-title">Tạo tài khoản đăng nhập mới</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreateOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form className="panel-body" onSubmit={handleCreateUser}>
              <div className="form-grid-2">
                <div>
                  <label className="field-label">Tên đăng nhập *</label>
                  <input
                    className="input mono"
                    required
                    minLength={3}
                    placeholder="vd: kinhdoanh01"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Vai trò *</label>
                  <select
                    className="select"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                  >
                    <option value="staff">Nhân viên / Khách</option>
                    <option value="admin">Admin tổng (toàn quyền)</option>
                  </select>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="field-label">Họ và tên *</label>
                  <input
                    className="input"
                    required
                    placeholder="Nguyễn Văn A"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="field-label">Mật khẩu ban đầu (tối thiểu 6 ký tự) *</label>
                  <input
                    type="password"
                    className="input"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <Loader2 size={15} className="spin" /> : null}
                  Tạo tài khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal đổi mật khẩu */}
      {resetUser && (
        <div className="modal-backdrop" onClick={() => setResetUser(null)}>
          <div className="modal-card" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h2 className="panel-title">Đổi mật khẩu: {resetUser.username}</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setResetUser(null)}>
                <X size={16} />
              </button>
            </div>
            <form className="panel-body" onSubmit={handleResetPassword}>
              <label className="field-label">Mật khẩu mới (tối thiểu 6 ký tự) *</label>
              <input
                type="password"
                className="input"
                required
                minLength={6}
                value={resetPass}
                onChange={(e) => setResetPass(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setResetUser(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  Lưu mật khẩu mới
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
