// ==========================================================================
// BCA BUDDY — UI UTILITIES, THEMES, MODALS & TOASTS
// Seshadripuram Degree College, Mysuru | V Sem Sec A
// ==========================================================================

const BCA_UI = {
  initTheme: () => {
    const savedTheme = localStorage.getItem('bca_theme') || 'light';
    BCA_UI.setTheme(savedTheme);
  },

  setTheme: (theme) => {
    if (theme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
    localStorage.setItem('bca_theme', theme);
  },

  toggleTheme: () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    BCA_UI.setTheme(next);
    BCA_UI.showToast(`Switched to ${next} mode`, 'info');
  },

  // Toast Notification System
  showToast: (message, type = 'info') => {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span>${type === 'success' ? '✅' : type === 'danger' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️'}</span>
      <span>${message}</span>
    `;

    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-10px)';
      toast.style.transition = '0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  },

  // Modal helpers
  openModal: (modalId) => {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('active');
  },

  closeModal: (modalId) => {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('active');
  }
};

window.addEventListener('DOMContentLoaded', BCA_UI.initTheme);
