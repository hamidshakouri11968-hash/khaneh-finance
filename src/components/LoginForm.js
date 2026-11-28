export function renderLoginForm() {
  return [
    '<section class="panel stack">',
    '  <h2>ورود به دفتر</h2>',
    '  <p class="muted">با ایمیل و گذرواژه حسابی که در Supabase ساخته اید وارد شوید.</p>',
    '  <form id="login-form" class="stack" novalidate>',
    '    <label class="field">ایمیل',
    '      <input type="email" name="email" autocomplete="email" dir="ltr" required />',
    '    </label>',
    '    <label class="field">گذرواژه',
    '      <input type="password" name="password" autocomplete="current-password" dir="ltr" required minlength="6" />',
    '    </label>',
    '    <button class="primary" type="submit">ورود</button>',
    '  </form>',
    '</section>',
  ].join('\n');
}
