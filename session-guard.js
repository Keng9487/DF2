// session-guard.js — 跨分頁共用登入狀態
// 修復重點（2026-12-25）：
// 1. 不再只認 window.supabaseClient。index.js（module）只會建立 window.supabase，
//    登入頁的 supabase-client.js 則會同時建立 window.supabase / window.supabaseClient，
//    兩種都認，缺一邊不再誤判為未登入。
// 2. 不再用 innerHTML 重建 #auth-buttons-container。那會刪掉 index.js 綁好的 #logoutBtn
//   （以及登入／註冊連結的 data-i18n），改成只切換現有按鈕的 hidden。
// 3. 沒有 client 時不再憑 localStorage 旗標就認定已登入：先等 client 出現（module 載入有延遲），
//    等不到就跳過這輪驗證、不動 UI，等下次心跳再驗。localStorage 旗標只是提示，不是憑證，
//    真正的權限仍由 Supabase session + RLS 決定。
// 4. 心跳（3 秒寫一次分頁存活）與完整驗證（getSession）分開，驗證改為 30 秒一次 + storage 事件觸發，
//    不再每 3 秒打一次 getSession。
(function () {
  const AUTH_KEY = 'df2_shared_session';
  const TABS_KEY = 'df2_alive_tabs';
  const LOGIN_PAGE = '登入.html';
  const REGISTER_PAGE = '註冊.html';
  const HEARTBEAT_MS = 3000;
  const SYNC_MS = 30000;
  const STALE_MS = 7000; // 超過 7 秒無心跳視為已關閉

  const tabId = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let lastVerifiedAt = 0;
  let syncInFlight = null;

  // 兩種 client 都認：module 版（index.js / 高樓.js）→ window.supabase，
  // 傳統版（supabase-client.js）→ window.supabaseClient（同時也會設 window.supabase）
  function getClient() {
    return window.supabase?.auth ? window.supabase
      : window.supabaseClient?.auth ? window.supabaseClient
      : null;
  }
  window.getSupabaseClient = getClient;

  async function waitForClient(timeoutMs = 2000) {
    const start = Date.now();
    while (!getClient() && Date.now() - start < timeoutMs) {
      await new Promise(r => setTimeout(r, 100));
    }
    return getClient();
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  function isAuthPage() {
    const p = decodeURIComponent(window.location.pathname);
    return p.endsWith(`/${LOGIN_PAGE}`) || p.endsWith(LOGIN_PAGE)
      || p.endsWith(`/${REGISTER_PAGE}`) || p.endsWith(REGISTER_PAGE);
  }

  function pruneDeadTabs() {
    const now = Date.now();
    const tabs = readJSON(TABS_KEY, {});
    const alive = {};
    for (const [id, ts] of Object.entries(tabs)) {
      if (now - ts <= STALE_MS) alive[id] = ts;
    }
    writeJSON(TABS_KEY, alive);
    return Object.keys(alive).length;
  }

  function touchHeartbeat() {
    const tabs = readJSON(TABS_KEY, {});
    tabs[tabId] = Date.now();
    writeJSON(TABS_KEY, tabs);
  }

  // 登入後顯示「信箱」，不是名稱：index.js 也是顯示信箱，兩邊要一致，
  // 否則 guard 每 30 秒同步一次就會把信箱蓋回名稱。
  function extractDisplayName(userInfo = {}, supaUser = null) {
    const meta = supaUser?.user_metadata?.display_name || supaUser?.user_metadata?.name;
    return supaUser?.email || userInfo.email || meta || userInfo.displayName || '已登入';
  }

  // 取得或建立登出按鈕，但絕不重建整個容器（保住 index.js 綁好的 listener 與 data-i18n 連結）
  function getLogoutButton() {
    let btn = document.getElementById('logoutBtn');
    const container = document.getElementById('auth-buttons-container');
    if (!btn && container) {
      btn = document.createElement('button');
      btn.id = 'logoutBtn';
      btn.type = 'button';
      btn.textContent = '登出';
      btn.style.cssText = 'padding: 6px 12px; background: #c53030; color: white; border: none; border-radius: 4px; cursor: pointer;';
      btn.addEventListener('click', () => window.logoutSharedSession());
      container.appendChild(btn);
    }
    return btn;
  }

  function setAuthLinksVisible(visible) {
    const container = document.getElementById('auth-buttons-container');
    if (!container) return;
    container.querySelectorAll('a').forEach(a => { a.hidden = !visible; });
  }

  function renderGuestUI() {
    // 顯示欄已拿掉，只切換按鈕
    setAuthLinksVisible(true);
    const btn = document.getElementById('logoutBtn');
    if (btn) btn.hidden = true;
  }

  function renderLoggedInUI(userInfo, supaUser = null) {
    // 顯示欄已拿掉，只切換按鈕（信箱／名稱仍存在共用登入旗標裡，供其他地方用，不再顯示）
    setAuthLinksVisible(false);
    const btn = getLogoutButton();
    if (btn) btn.hidden = false;
  }

  window.setSharedLoginSession = function (userInfo = {}) {
    pruneDeadTabs();
    const cleanUser = {
      id: userInfo.id || null,
      email: userInfo.email || null,
      displayName: userInfo.displayName || userInfo.email || '已登入'
    };
    writeJSON(AUTH_KEY, { active: true, user: cleanUser, updatedAt: Date.now() });
    touchHeartbeat();
    renderLoggedInUI(cleanUser);
  };

  window.logoutSharedSession = async function () {
    localStorage.removeItem(AUTH_KEY);
    const tabs = readJSON(TABS_KEY, {});
    delete tabs[tabId];
    writeJSON(TABS_KEY, tabs);

    const client = getClient();
    if (client?.auth) {
      try { await client.auth.signOut(); } catch {}
    }
    renderGuestUI();
    // 與 index.js 的登出行為統一：登出後回登入頁（已在登入頁就不跳）
    if (!isAuthPage()) window.location.href = LOGIN_PAGE;
  };

  async function syncSessionState(force = false) {
    if (isAuthPage()) return;
    if (syncInFlight) return syncInFlight;
    syncInFlight = (async () => {
      try {
        const session = readJSON(AUTH_KEY, null);
        const aliveCount = pruneDeadTabs();

        // 沒有登入旗標，或沒有存活分頁 → 維持匿名觀看，不強制跳轉
        if (!session || !session.active || aliveCount === 0) {
          localStorage.removeItem(AUTH_KEY);
          const client = await waitForClient(1000);
          if (client?.auth) {
            try {
              const { data } = await client.auth.getSession();
              if (data?.session) await client.auth.signOut();
            } catch {}
          }
          renderGuestUI();
          return;
        }

        // 30 秒內驗證過、且不是 storage 事件強制驗證，就只更新心跳，不再打 getSession
        if (!force && Date.now() - lastVerifiedAt < SYNC_MS) {
          touchHeartbeat();
          return;
        }

        const client = await waitForClient(2000);
        if (!client) {
          // module 版 client 還沒載好：不要憑旗標認定已登入，也不要誤判登出，留到下次心跳再驗
          touchHeartbeat();
          return;
        }

        let supaUser = null;
        try {
          const { data } = await client.auth.getSession();
          if (!data?.session) {
            localStorage.removeItem(AUTH_KEY);
            renderGuestUI();
            return;
          }
          supaUser = data.session.user;
        } catch {
          renderGuestUI();
          return;
        }
        lastVerifiedAt = Date.now();

        const resolvedName = extractDisplayName(session.user, supaUser);
        const updatedUser = { id: supaUser?.id || session.user?.id || null, email: supaUser?.email || session.user?.email || null, displayName: resolvedName };
        writeJSON(AUTH_KEY, { ...session, user: updatedUser, updatedAt: Date.now() });
        touchHeartbeat();
        renderLoggedInUI(updatedUser, supaUser);
      } finally {
        syncInFlight = null;
      }
    })();
    return syncInFlight;
  }

  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    const tabs = readJSON(TABS_KEY, {});
    delete tabs[tabId];
    writeJSON(TABS_KEY, tabs);
    if (Object.keys(tabs).length === 0) localStorage.removeItem(AUTH_KEY);
  });

  window.addEventListener('storage', (event) => {
    if (event.key === AUTH_KEY && !isAuthPage()) syncSessionState(true);
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !isAuthPage()) syncSessionState(true);
  });

  document.addEventListener('DOMContentLoaded', () => {
    touchHeartbeat();
    syncSessionState(true);
    setInterval(touchHeartbeat, HEARTBEAT_MS);
    setInterval(() => { if (!isAuthPage()) syncSessionState(); }, SYNC_MS);
  });
})();
