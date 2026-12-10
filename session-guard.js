// session-guard.js
(function () {
  const AUTH_KEY = 'df2_shared_session';
  const TABS_KEY = 'df2_alive_tabs';
  const LOGIN_PAGE = '登入.html';
  const HEARTBEAT_MS = 3000;
  const STALE_MS = 7000; // 超過 7 秒無心跳視為已關閉

  const tabId = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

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

  function isLoginPage() {
    const p = decodeURIComponent(window.location.pathname);
    return p.endsWith(`/${LOGIN_PAGE}`) || p.endsWith(LOGIN_PAGE);
  }

  function pruneDeadTabs() {
    const now = Date.now();
    const tabs = readJSON(TABS_KEY, {});
    const alive = {};
    for (const [id, ts] of Object.entries(tabs)) {
      if (now - ts <= STALE_MS) {
        alive[id] = ts;
      }
    }
    writeJSON(TABS_KEY, alive);
    return Object.keys(alive).length;
  }

  function touchHeartbeat() {
    const tabs = readJSON(TABS_KEY, {});
    tabs[tabId] = Date.now();
    writeJSON(TABS_KEY, tabs);
  }

  function extractDisplayName(userInfo = {}, supaUser = null) {
    const metaDisplayName = supaUser?.user_metadata?.display_name;
    return metaDisplayName || userInfo.displayName || '已登入';
  }

  function renderGuestUI() {
    const nameEl = document.getElementById('user-name-display');
    const authBtnsEl = document.getElementById('auth-buttons-container');
    if (nameEl) {
      nameEl.textContent = '未登入';
    }
    if (authBtnsEl) {
      authBtnsEl.innerHTML = `
        <a href="登入.html" style="padding: 6px 12px; background: #3182ce; color: white; text-decoration: none; border-radius: 4px; margin-right: 5px;">登入</a>
        <a href="註冊.html" style="padding: 6px 12px; background: #38a169; color: white; text-decoration: none; border-radius: 4px;">註冊</a>
      `;
    }
  }

  function renderLoggedInUI(userInfo, supaUser = null) {
    const nameEl = document.getElementById('user-name-display');
    const authBtnsEl = document.getElementById('auth-buttons-container');
    const displayName = extractDisplayName(userInfo, supaUser);

    if (nameEl) {
      nameEl.textContent = `👤 ${displayName}`;
    }
    if (authBtnsEl) {
      authBtnsEl.innerHTML = `
        <button type="button" onclick="window.logoutSharedSession()" style="padding: 6px 12px; background: #c53030; color: white; border: none; border-radius: 4px; cursor: pointer;">登出</button>
      `;
    }
  }

  window.setSharedLoginSession = function (userInfo = {}) {
    pruneDeadTabs();
    const cleanUser = {
      id: userInfo.id || null,
      displayName: userInfo.displayName || '已登入'
    };
    writeJSON(AUTH_KEY, {
      active: true,
      user: cleanUser,
      updatedAt: Date.now()
    });
    touchHeartbeat();
    renderLoggedInUI(cleanUser);
  };

  window.logoutSharedSession = async function () {
    localStorage.removeItem(AUTH_KEY);
    const tabs = readJSON(TABS_KEY, {});
    delete tabs[tabId];
    writeJSON(TABS_KEY, tabs);

    if (window.supabaseClient?.auth) {
      try {
        await window.supabaseClient.auth.signOut();
      } catch {}
    }

    renderGuestUI();
  };

  async function syncSessionState() {
    if (isLoginPage()) return;

    const session = readJSON(AUTH_KEY, null);
    const aliveCount = pruneDeadTabs();

    // 沒有登入旗標，或沒有存活分頁（代表先前關閉分頁/瀏覽器）→ 維持匿名觀看，不強制跳轉
    if (!session || !session.active || aliveCount === 0) {
      localStorage.removeItem(AUTH_KEY);
      if (window.supabaseClient?.auth) {
        try {
          const { data } = await window.supabaseClient.auth.getSession();
          if (data?.session) {
            await window.supabaseClient.auth.signOut();
          }
        } catch {}
      }
      renderGuestUI();
      return;
    }

    let supaUser = null;
    if (window.supabaseClient?.auth) {
      try {
        const { data } = await window.supabaseClient.auth.getSession();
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
    }

    const resolvedName = extractDisplayName(session.user, supaUser);
    const updatedUser = {
      id: supaUser?.id || session.user?.id || null,
      displayName: resolvedName
    };

    writeJSON(AUTH_KEY, {
      ...session,
      user: updatedUser,
      updatedAt: Date.now()
    });

    touchHeartbeat();
    renderLoggedInUI(updatedUser, supaUser);
  }

  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    const tabs = readJSON(TABS_KEY, {});
    delete tabs[tabId];
    writeJSON(TABS_KEY, tabs);

    if (Object.keys(tabs).length === 0) {
      localStorage.removeItem(AUTH_KEY);
    }
  });

  window.addEventListener('storage', (event) => {
    if (event.key === AUTH_KEY && !isLoginPage()) {
      syncSessionState();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    syncSessionState();
    setInterval(() => {
      if (!isLoginPage()) {
        syncSessionState();
      }
    }, HEARTBEAT_MS);
  });
})();