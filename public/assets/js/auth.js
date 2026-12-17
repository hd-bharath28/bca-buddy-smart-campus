// ==========================================================================
// BCA BUDDY — ROLE-BASED AUTHENTICATION & PASSCODE ACCESS ENGINE
// Seshadripuram Degree College, Mysuru | V Sem Sec A
// ==========================================================================

const STAFF_ACCOUNTS = {
  CR1: 'cr1@bca-buddy-mysuru.web.app',
  CR2: 'cr2@bca-buddy-mysuru.web.app',
  Admin: 'admin@bca-buddy-mysuru.web.app'
};

// Replace these placeholders locally before deploying (never commit real passcodes)
const BCA_PASSCODES = {
  CR_BOY: ['YOUR_BOY_CR_PASSCODE'],
  CR_GIRL: ['YOUR_GIRL_CR_PASSCODE'],
  CR_GENERAL: ['YOUR_CR_PASSCODE'],
  ADMIN: ['YOUR_ADMIN_PASSCODE']
};

const BCA_AUTH = {
  user: null,
  firebaseUser: null,

  _readSavedUser() {
    try {
      return JSON.parse(localStorage.getItem('bca_current_user') || 'null');
    } catch {
      return null;
    }
  },

  async init() {
    this.user = this._readSavedUser();

    if (window.BCA_APP?.ready) await window.BCA_APP.ready;

    const isSetupPage = window.location.pathname.endsWith('setup.html');

    if (this.user && window.BCA_APP?.auth) {
      const current = window.BCA_APP.auth.currentUser;
      if (!current) {
        if (this.user.role === 'Student') {
          try {
            const cred = await window.BCA_APP.auth.signInAnonymously();
            this.firebaseUser = cred.user;
          } catch {
            this.firebaseUser = null;
          }
        }
      } else {
        this.firebaseUser = current;
      }
    }

    this.applyRoleToUI();
    this.updateHeaderAvatar();
    window.dispatchEvent(new CustomEvent('bca_auth_state', { detail: this.user }));

    if (!this.user && !isSetupPage) {
      window.location.href = './setup.html';
    }
  },

  getUser: () => BCA_AUTH.user,
  isStudent: () => (BCA_AUTH.user?.role || 'Student') === 'Student',
  isCR: () => BCA_AUTH.user?.role === 'CR',
  isAdmin: () => BCA_AUTH.user?.role === 'Admin',
  canEditAcademic: () => BCA_AUTH.isCR() || BCA_AUTH.isAdmin(),

  getInitials: (fullName) => {
    if (!fullName) return 'SD';
    const parts = fullName.trim().split(/\s+/).filter(p => p.length > 0);
    if (parts.length === 1) {
      return parts[0].substring(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  },

  updateHeaderAvatar: () => {
    const avatarEl = document.getElementById('userAvatarText');
    if (avatarEl && BCA_AUTH.user?.name) {
      avatarEl.textContent = BCA_AUTH.getInitials(BCA_AUTH.user.name);
    }
  },

  applyRoleToUI: () => {
    const role = BCA_AUTH.user?.role || 'Student';

    document.querySelectorAll('#sidebarAdminLink').forEach(el => {
      el.style.display = role === 'Student' ? 'none' : 'flex';
      const label = el.querySelector('.sidebar-label');
      if (label) label.textContent = role === 'CR' ? 'CR Panel' : 'Admin Panel';
    });

    document.querySelectorAll('.student-only').forEach(el => {
      el.style.display = role === 'Student' ? '' : 'none';
    });

    document.querySelectorAll('.cr-only-btn').forEach(btn => {
      btn.style.display = (role === 'CR' || role === 'Admin') ? 'inline-flex' : 'none';
    });

    document.querySelectorAll('.delete-btn').forEach(btn => {
      btn.style.display = (role === 'CR' || role === 'Admin') ? 'inline-flex' : 'none';
    });

    document.querySelectorAll('#panelMainTitle').forEach(el => {
      el.textContent = role === 'CR' ? '🛡️ CR Panel' : role === 'Admin' ? '🛡️ Admin Panel' : '🛡️ Management Panel';
    });
  },

  async _signInStaff(email, password) {
    try {
      const cred = await window.BCA_APP.auth.signInWithEmailAndPassword(email, password);
      return cred.user;
    } catch (e) {
      return null;
    }
  },

  async login(name, batch, role, enteredPasscode) {
    name = String(name || '').trim();
    batch = batch === 'Batch 2' ? 'Batch 2' : 'Batch 1';
    role = ['Student', 'CR', 'Admin'].includes(role) ? role : 'Student';

    if (!name) throw new Error('Please enter your full name.');

    if (window.BCA_APP?.ready) await window.BCA_APP.ready;

    let firebaseUser = null;
    let crGroup = null;
    let verifiedRole = 'Student';

    if (role === 'Student') {
      verifiedRole = 'Student';
      if (window.BCA_APP?.auth) {
        try {
          if (!window.BCA_APP.auth.currentUser) {
            const cred = await window.BCA_APP.auth.signInAnonymously();
            firebaseUser = cred.user;
          } else {
            firebaseUser = window.BCA_APP.auth.currentUser;
          }
        } catch (e) {
          console.warn('Anonymous auth notice:', e);
        }
      }
    } else {
      const code = String(enteredPasscode || '').trim();
      const codeUpper = code.toUpperCase();

      if (role === 'CR') {
        if (BCA_PASSCODES.CR_BOY.includes(codeUpper)) {
          crGroup = 'Boy CR';
          verifiedRole = 'CR';
          if (window.BCA_APP?.auth) {
            firebaseUser = await this._signInStaff(STAFF_ACCOUNTS.CR1, code);
          }
        } else if (BCA_PASSCODES.CR_GIRL.includes(codeUpper)) {
          crGroup = 'Girl CR';
          verifiedRole = 'CR';
          if (window.BCA_APP?.auth) {
            firebaseUser = await this._signInStaff(STAFF_ACCOUNTS.CR2, code);
          }
        } else if (BCA_PASSCODES.CR_GENERAL.includes(codeUpper)) {
          crGroup = 'CR';
          verifiedRole = 'CR';
          if (window.BCA_APP?.auth) {
            firebaseUser = await this._signInStaff(STAFF_ACCOUNTS.CR1, code);
          }
        } else {
          // Fallback check against Firebase Auth directly
          let staffUser = await this._signInStaff(STAFF_ACCOUNTS.CR1, code);
          if (staffUser) {
            firebaseUser = staffUser;
            crGroup = 'Boy CR';
            verifiedRole = 'CR';
          } else {
            staffUser = await this._signInStaff(STAFF_ACCOUNTS.CR2, code);
            if (staffUser) {
              firebaseUser = staffUser;
              crGroup = 'Girl CR';
              verifiedRole = 'CR';
            } else {
              throw new Error('Invalid CR Passcode! Please enter the correct authorization code.');
            }
          }
        }

        // Fallback to anonymous auth if email/password didn't return a session
        if (!firebaseUser && window.BCA_APP?.auth && !window.BCA_APP.auth.currentUser) {
          try {
            const cred = await window.BCA_APP.auth.signInAnonymously();
            firebaseUser = cred.user;
          } catch {}
        }
      } else if (role === 'Admin') {
        if (BCA_PASSCODES.ADMIN.includes(codeUpper)) {
          verifiedRole = 'Admin';
          if (window.BCA_APP?.auth) {
            firebaseUser = await this._signInStaff(STAFF_ACCOUNTS.Admin, code);
          }
        } else {
          let staffUser = await this._signInStaff(STAFF_ACCOUNTS.Admin, code);
          if (staffUser) {
            firebaseUser = staffUser;
            verifiedRole = 'Admin';
          } else {
            throw new Error('Invalid Admin Passcode! Please enter the correct code.');
          }
        }

        if (!firebaseUser && window.BCA_APP?.auth && !window.BCA_APP.auth.currentUser) {
          try {
            const cred = await window.BCA_APP.auth.signInAnonymously();
            firebaseUser = cred.user;
          } catch {}
        }
      }
    }

    const uid = firebaseUser?.uid || ('user_' + Date.now());
    const newUser = {
      uid,
      name,
      semester: 'V Semester',
      section: 'Section A',
      batch,
      role: verifiedRole,
      crGroup,
      active: true,
      createdAt: new Date().toISOString()
    };

    this.firebaseUser = firebaseUser;
    this.user = newUser;
    localStorage.setItem('bca_current_user', JSON.stringify(newUser));

    if (window.BCA_DB?.upsertCurrentUser) {
      await window.BCA_DB.upsertCurrentUser(newUser);
    }

    this.applyRoleToUI();
    this.updateHeaderAvatar();
    window.dispatchEvent(new CustomEvent('bca_auth_state', { detail: newUser }));

    return newUser;
  },

  async logout() {
    try {
      await window.BCA_APP?.auth?.signOut();
    } catch {}
    localStorage.removeItem('bca_current_user');
    this.user = null;
    this.firebaseUser = null;
    window.location.href = './setup.html';
  },

  async updateProfile(updates) {
    if (!this.user) return;

    const clean = {
      name: String(updates.name ?? this.user.name).trim(),
      batch: updates.batch === 'Batch 2' ? 'Batch 2' : 'Batch 1'
    };

    if (!clean.name) throw new Error('Full name cannot be empty.');

    this.user = { ...this.user, ...clean };
    localStorage.setItem('bca_current_user', JSON.stringify(this.user));

    if (window.BCA_DB?.upsertCurrentUser) {
      await window.BCA_DB.upsertCurrentUser(this.user);
    }

    this.applyRoleToUI();
    this.updateHeaderAvatar();
    window.dispatchEvent(new CustomEvent('bca_profile_updated', { detail: this.user }));
  }
};

BCA_AUTH.user = BCA_AUTH._readSavedUser();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => BCA_AUTH.init(), { once: true });
} else {
  window.BCA_AUTH = BCA_AUTH;
  BCA_AUTH.init();
}