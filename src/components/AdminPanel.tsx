import { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Save,
  Shield,
  Sliders,
  Unlock,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api, formatDateTime } from '../api/client';
import type { AuditLogItem, PricingConfigInfo, UserInfo, UserRole } from '../types';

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
  update_pricing_config: 'Cập nhật giá tôn v6.0',
  seed_oc_catalog: 'Nạp bảng ốc vít OC',
  create_user: 'Tạo tài khoản',
  update_user: 'Cập nhật tài khoản',
  change_password: 'Đổi mật khẩu',
};

export function AdminPanel({ currentUser }: AdminPanelProps) {
  const [subTab, setSubTab] = useState<'pricing' | 'users' | 'audit'>('pricing');
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [pricingCfg, setPricingCfg] = useState<PricingConfigInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('staff');
  const [saving, setSaving] = useState(false);
  const [seedingOc, setSeedingOc] = useState(false);

  const [resetUser, setResetUser] = useState<UserInfo | null>(null);
  const [resetPass, setResetPass] = useState('');

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [u, l, cfg] = await Promise.all([
        api.listUsers(),
        api.listAuditLogs(80),
        api.getPricingConfig(),
      ]);
      setUsers(u);
      setLogs(l);
      setPricingCfg(cfg);
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Không tải được dữ liệu quản trị.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pricingCfg) return;
    setSaving(true);
    setNotice(null);
    try {
      const updated = await api.updatePricingConfig(pricingCfg);
      setPricingCfg(updated);
      setNotice({ type: 'success', text: 'Đã lưu cấu hình đơn giá gia công Bao_gia_v6.0.' });
      const freshLogs = await api.listAuditLogs(80);
      setLogs(freshLogs);
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi lưu đơn giá v6.0.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSeedOc = async () => {
    setSeedingOc(true);
    setNotice(null);
    try {
      const res = await api.seedOcCatalog();
      setNotice({
        type: 'success',
        text: `Đã đồng bộ bảng giá Bulong/Ecu/Thanh nối (sheet OC): +${res.created} mã mới, ~${res.updated} mã cập nhật.`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Lỗi nạp bảng giá OC.' });
    } finally {
      setSeedingOc(false);
    }
  };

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
            Cấu hình đơn giá gia công tôn v6.0 (vnđ/kg), quản lý tài khoản nhân viên và kiểm soát nhật ký hệ thống.
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={seedingOc}
            onClick={handleSeedOc}
          >
            {seedingOc ? <Loader2 size={15} className="spin" /> : <Database size={15} />}
            Nạp bảng ốc vít &amp; nối (OC)
          </button>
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
          className={`mode-tab ${subTab === 'pricing' ? 'active' : ''}`}
          onClick={() => setSubTab('pricing')}
        >
          <Sliders size={15} />
          Đơn giá gia công v6.0 (vnđ/kg)
        </button>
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
          Nhật ký kiểm soát ({logs.length})
        </button>
      </div>

      {loading ? (
        <div className="panel">
          <div className="empty-state">
            <Loader2 size={22} className="spin" />
            <p>Đang tải dữ liệu quản trị...</p>
          </div>
        </div>
      ) : subTab === 'pricing' && pricingCfg ? (
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Thông số công thức Bao_gia_v6.0 (Cơ điện Tuấn Anh)</h2>
          </div>
          <form className="panel-body" onSubmit={handleSavePricing}>
            <div className="meta-grid">
              <div>
                <label className="field-label">Máng cáp thẳng (vnđ/kg)</label>
                <input
                  type="number"
                  step={500}
                  className="input mono"
                  value={pricingCfg.mc_per_kg}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, mc_per_kg: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="field-label">Phụ kiện máng L/T/X/Co (vnđ/kg)</label>
                <input
                  type="number"
                  step={500}
                  className="input mono"
                  value={pricingCfg.mc_fitting_per_kg}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, mc_fitting_per_kg: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="field-label">Thang cáp thẳng (vnđ/kg)</label>
                <input
                  type="number"
                  step={500}
                  className="input mono"
                  value={pricingCfg.tc_per_kg}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, tc_per_kg: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="field-label">Nắp thang cáp (vnđ/kg)</label>
                <input
                  type="number"
                  step={500}
                  className="input mono"
                  value={pricingCfg.tc_cover_per_kg}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, tc_cover_per_kg: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="field-label">Phụ kiện thang L/T/X/Co (vnđ/kg)</label>
                <input
                  type="number"
                  step={500}
                  className="input mono"
                  value={pricingCfg.tc_fitting_per_kg}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, tc_fitting_per_kg: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="field-label">Vỏ tủ điện (vnđ/kg)</label>
                <input
                  type="number"
                  step={500}
                  className="input mono"
                  value={pricingCfg.vt_per_kg}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, vt_per_kg: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="field-label">Hệ số Mạ kẽm nhúng nóng</label>
                <input
                  type="number"
                  step={0.05}
                  className="input mono"
                  value={pricingCfg.hot_dip_galv_multiplier}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, hot_dip_galv_multiplier: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="field-label">Hệ số Inox 304</label>
                <input
                  type="number"
                  step={0.1}
                  className="input mono"
                  value={pricingCfg.inox_multiplier}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, inox_multiplier: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="field-label">Chiều dài cây tiêu chuẩn (mm)</label>
                <input
                  type="number"
                  step={100}
                  className="input mono"
                  value={pricingCfg.default_length_mm}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, default_length_mm: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="field-label">Người liên hệ trên mẫu Excel</label>
                <input
                  className="input"
                  value={pricingCfg.sender_contact_name}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, sender_contact_name: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Số điện thoại trên mẫu Excel</label>
                <input
                  className="input mono"
                  value={pricingCfg.sender_phone}
                  onChange={(e) => setPricingCfg({ ...pricingCfg, sender_phone: e.target.value })}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
                Lưu cấu hình đơn giá v6.0
              </button>
            </div>
          </form>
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
