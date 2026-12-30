import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api, getStoredToken, setOnUnauthorized, setStoredToken } from './api/client';
import { AdminPanel } from './components/AdminPanel';
import { AttachmentsManager } from './components/AttachmentsManager';
import { CatalogManager } from './components/CatalogManager';
import { LoginPage } from './components/LoginPage';
import { QuoteHistory } from './components/QuoteHistory';
import { QuoteWorkspace } from './components/QuoteWorkspace';
import { Sidebar, type ActiveTab } from './components/Sidebar';
import type { HealthStatus, PriceItem, QuoteDetail, QuoteListItem, UserInfo } from './types';

export default function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserInfo | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('workspace');
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [backendError, setBackendError] = useState(false);
  const [catalog, setCatalog] = useState<PriceItem[]>([]);
  const [history, setHistory] = useState<QuoteListItem[]>([]);
  const [loadedQuote, setLoadedQuote] = useState<QuoteDetail | null>(null);

  const handleLogout = useCallback(() => {
    setStoredToken(null);
    setCurrentUser(null);
    setCatalog([]);
    setHistory([]);
    setLoadedQuote(null);
    setActiveTab('workspace');
  }, []);

  useEffect(() => {
    setOnUnauthorized(handleLogout);
  }, [handleLogout]);

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [h, cat, quotes] = await Promise.all([
        api.getHealth(),
        api.listCatalog(),
        api.listQuotes(),
      ]);
      setHealth(h);
      setCatalog(cat);
      setHistory(quotes);
      setBackendError(false);
    } catch {
      setBackendError(true);
    }
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      const token = getStoredToken();
      if (!token) {
        setAuthChecking(false);
        return;
      }
      try {
        const me = await api.getMe();
        setCurrentUser(me);
      } catch {
        setStoredToken(null);
      } finally {
        setAuthChecking(false);
      }
    };
    restoreSession();
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadWorkspaceData();
    }
  }, [currentUser, loadWorkspaceData]);

  const handleOpenSavedQuote = (detail: QuoteDetail) => {
    setLoadedQuote(detail);
    setActiveTab('workspace');
  };

  if (authChecking) {
    return (
      <div className="login-shell">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--ink-secondary)' }}>
          <Loader2 size={20} className="spin" />
          <span>Đang kiểm tra phiên đăng nhập...</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginPage onLoginSuccess={(user) => setCurrentUser(user)} />;
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        catalogCount={catalog.length}
        historyCount={history.length}
        health={health}
        backendError={backendError}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      <main className="main-area">
        {activeTab === 'workspace' && (
          <QuoteWorkspace
            currentUser={currentUser}
            loadedQuote={loadedQuote}
            onClearLoadedQuote={() => setLoadedQuote(null)}
            onQuoteSaved={loadWorkspaceData}
            onCatalogUpdated={loadWorkspaceData}
          />
        )}

        {activeTab === 'catalog' && (
          <CatalogManager items={catalog} currentUser={currentUser} onRefresh={loadWorkspaceData} />
        )}

        {activeTab === 'history' && (
          <QuoteHistory
            quotes={history}
            currentUser={currentUser}
            onOpenQuote={handleOpenSavedQuote}
            onRefresh={loadWorkspaceData}
          />
        )}

        {activeTab === 'attachments' && <AttachmentsManager />}

        {activeTab === 'admin' && currentUser.role === 'admin' && <AdminPanel currentUser={currentUser} />}
      </main>
    </div>
  );
}
