(() => {
 'use strict';
 const button = document.querySelector('#confirm');
 const heading = document.querySelector('#heading');
 const message = document.querySelector('#message');
 const provided = new URLSearchParams(location.hash.slice(1)).get('token_hash');
 if (!provided || !/^(?:pkce_)?[a-f0-9]{64}$/i.test(provided)) return;
 let token = provided;
 history.replaceState(null, '', location.pathname);
 message.textContent = 'Confirm that this email address belongs to you. Then sign in where you started.';
 button.hidden = false;
 button.addEventListener('click', async () => {
  if (!token || button.disabled) return;
  button.disabled = true;
  message.textContent = 'Confirming your email…';
  try {
   const response = await fetch('https://xetikpulybvhpyerycst.supabase.co/auth/v1/verify', {
    method: 'POST', headers: {'Content-Type': 'application/json', apikey: 'sb_publishable_z1DufwPCcYSEdhUs4zkZOw_iVABXn--'},
    body: JSON.stringify({token_hash: token, type: 'signup'}), cache: 'no-store',
    credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(12000)
   });
   if (response.body) void response.body.cancel().catch(() => {});
   if (!response.ok) {
    if (response.status === 429 || response.status >= 500) {
     message.textContent = 'Verification is temporarily unavailable. Wait a moment and try again.';
     return;
    }
    token = '';
    button.hidden = true;
    heading.textContent = 'Link no longer valid';
    message.textContent = 'Use the newest email. If you already confirmed your account, return to the shop and sign in.';
    return;
   }
   token = '';
   button.hidden = true;
   heading.textContent = 'Email confirmed';
   message.textContent = 'You can close this page and sign in on the device where you created your Loop & Little account.';
  } catch {
   message.textContent = 'We couldn’t reach the verification service. Check your connection and try again.';
  } finally {
   button.disabled = false;
  }
 });
})();
