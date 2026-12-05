(() => {
  const picker = document.getElementById('theme-picker');
  if (!picker) return;
  const key = 'taiwan-field-guide-theme';
  let saved = 'auto';
  try {
    const value = localStorage.getItem(key);
    if (value === 'light' || value === 'dark') saved = value;
  } catch (_) {
    // The system preference still works when storage is unavailable.
  }
  picker.value = saved;
  picker.addEventListener('change', () => {
    const value = picker.value;
    if (value === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = value;
    try {
      if (value === 'auto') localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (_) {
      // Keep the selection for this page even if it cannot be saved.
    }
  });
})();
