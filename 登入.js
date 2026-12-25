import { supabase } from './auth.js';

const loginForm = document.getElementById('login-form');
const messageEl = document.getElementById('login-message');

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  messageEl.style.color = '#e2e8f0';
  messageEl.textContent = '登入驗證中...';

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    messageEl.style.color = '#fc8181';
    messageEl.textContent = '登入失敗: ' + error.message;
    return;
  }

  messageEl.style.color = '#68d391';
  messageEl.textContent = '登入成功！正在跳轉回主頁...';
  setTimeout(() => { location.href = 'index.html'; }, 1000);
});