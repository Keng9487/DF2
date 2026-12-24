// supabase-client.js — 給「非 module」的傳統頁面（登入頁、註冊頁）共用的單一 client
// 用法（順序不能亂）：
//   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
//   <script src="supabase-client.js"></script>
//   <script src="session-guard.js"></script>
//   <script src="登入.js"></script>
//
// 注意：index.html / 高樓.html 是 type="module"，它們在各自的 JS 裡用 import 建立 client，
// 不要再載入這個檔案，否則會建出第二個 client、重複訂閱 Realtime。
// 這個檔案只會建立一次：若 window.supabaseClient 已存在就直接沿用。
(function () {
  if (window.supabaseClient?.auth) {
    window.supabase = window.supabaseClient;
    return;
  }
  if (!window.supabase?.createClient) {
    console.error('supabase-client.js: 找不到 UMD 的 supabase，請確認 CDN script 在它之前載入。');
    return;
  }
  // 安全提醒：這是 anon key（前端本來就會公開），絕對不要放 service_role key。
  // 真正的權限必須靠 Supabase RLS 擋，見 rls-policies.sql。
  const supabaseUrl = 'https://yasnbvmngdxkukuxvafc.supabase.co';
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlhc25idm1uZ2R4a3VrdXh2YWZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY4Mjc0MzUsImV4cCI6MjEwMjQwMzQzNX0.ht7XqIdRczGIdVE-oljEplFLEOHyxb7zZSI_pnDDP4w';
  const client = window.supabase.createClient(supabaseUrl, supabaseKey, {
    auth: {
      storage: window.localStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true
    }
  });
  window.supabaseClient = client;
  window.supabase = client;
})();
