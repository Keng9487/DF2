import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const URL_ = 'https://yasnbvmngdxkukuxvafc.supabase.co';
const KEY = 'sb_publishable_ApB_WCVnl-tJKxxxV1jj_w_sSuCgUOL';
const SEEN = 'df2_last_seen';
const LIMIT = 150000; // 2.5 分鐘
const expired = () => Date.now() - Number(localStorage.getItem(SEEN) || 0) > LIMIT;
const beat = () => localStorage.setItem(SEEN, String(Date.now()));

// 建立客戶端前，先清掉過期的登入資料
if (expired()) localStorage.removeItem('sb-yasnbvmngdxkukuxvafc-auth-token');
beat();

export const supabase = createClient(URL_, KEY);
window.supabase = window.supabaseClient = supabase;

export async function logout() {
  await supabase.auth.signOut({ scope: 'local' });
  location.href = '登入.html';
}
window.logoutSharedSession = logout;

async function check() {
  if (expired()) await supabase.auth.signOut({ scope: 'local' });
  beat();
}
setInterval(check, 10000);
document.addEventListener('visibilitychange', check);

const needLogin = document.body.hasAttribute('data-require-login');
supabase.auth.onAuthStateChange((_event, session) => {
  if (!session && needLogin) return location.replace('登入.html');
  document.querySelectorAll('#auth-buttons-container a').forEach(a => { a.hidden = !!session; });
  const btn = document.getElementById('logoutBtn');
  if (btn) btn.hidden = !session;
});
document.getElementById('logoutBtn')?.addEventListener('click', logout);