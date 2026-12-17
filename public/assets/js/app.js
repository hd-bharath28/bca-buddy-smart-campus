// ==========================================================================
// BCA BUDDY — HOME DASHBOARD CONTROLLER
// Seshadripuram Degree College, Mysuru | V Sem Sec A
// ==========================================================================

const BCA_APP_MAIN = {
  async init() {
    // 1. Attach listeners FIRST so no refresh events are missed
    window.addEventListener('bca_status_refresh', () => this.renderLiveStatus());
    window.addEventListener('bca_auth_state', () => {
      BCA_AUTH.applyRoleToUI();
      this.renderGreeting();
      this.renderLiveStatus();
      this.updateMobileNav();
    });
    window.addEventListener('bca_profile_updated', () => {
      this.renderGreeting();
      this.renderLiveStatus();
    });

    // 2. Render UI
    this.renderGreeting();
    this.renderAlerts();
    this.updateMobileNav();

    // 3. Render Status (waits for timetable data)
    await this.renderLiveStatus();

    // 4. Periodic refresh every 30 seconds
    setInterval(() => this.renderLiveStatus(), 30000);
  },

  updateMobileNav() {
    const user = BCA_AUTH.getUser();
    const isStaff = user && (user.role === 'CR' || user.role === 'Admin');
    const nav = document.querySelector('.bottom-nav');
    if (!nav) return;

    let panelLink = document.getElementById('mobilePanelNav');
    if (isStaff) {
      if (!panelLink) {
        panelLink = document.createElement('a');
        panelLink.id = 'mobilePanelNav';
        panelLink.href = './admin.html';
        panelLink.className = 'nav-item';
        panelLink.innerHTML = `<span class="nav-icon">🛡️</span><span>${user.role === 'CR' ? 'CR Panel' : 'Admin'}</span>`;
        nav.appendChild(panelLink);
      }
    } else if (panelLink) {
      panelLink.remove();
    }
  },

  renderGreeting() {
    const greetingEl = document.getElementById('greetingTitle');
    const userSubEl = document.getElementById('userSubtitle');
    const avatarEl = document.getElementById('userAvatarText');
    if (!greetingEl || !userSubEl) return;

    const user = BCA_AUTH.getUser();
    const now = new Date();
    const hour = now.getHours();
    const salutation = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

    const name = user?.name?.trim() || 'Student';
    const initials = BCA_AUTH.getInitials ? BCA_AUTH.getInitials(name) : 'ST';

    greetingEl.textContent = `${salutation}, ${name.split(/\s+/)[0]} 👋`;
    userSubEl.textContent = `${user?.semester || 'V Semester'} • ${user?.section || 'Section A'} • ${user?.batch || 'Batch 1'} | ${now.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`;
    if (avatarEl) avatarEl.textContent = initials;
  },

  renderAlerts() {
    const alertArea = document.getElementById('homeAlertArea');
    if (!alertArea || !window.BCA_DB) return;

    let holidays = [], exams = [], notices = [];
    const redraw = () => {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
      let html = '';

      const holiday = holidays.find(h => h.date === todayStr);
      if (holiday) {
        html += `<div class="alert-card holiday-alert fade-in"><div class="alert-icon">🎉</div><div class="alert-content"><span class="alert-tag">College Holiday</span><div class="alert-title">${holiday.title || 'Holiday Today'}</div><div class="alert-sub">${holiday.description || 'Classes are suspended today.'}</div></div></div>`;
      }

      exams.filter(e => e.date === todayStr).slice(0, 1).forEach(ex => {
        html += `<div class="alert-card exam-alert fade-in"><div class="alert-icon">📝</div><div class="alert-content"><span class="alert-tag">Today's Exam</span><div class="alert-title">${ex.examType || 'Exam'}: ${ex.subject}</div><div class="alert-sub">${BCA_TIMETABLE.format12Hour(ex.startTime)} – ${BCA_TIMETABLE.format12Hour(ex.endTime)}</div></div></div>`;
      });

      notices.filter(n => n.isHomeAlert).forEach(n => {
        const age = now - new Date(n.createdAt);
        if (age <= 2 * 24 * 60 * 60 * 1000) {
          html += `<div class="alert-card notice-alert fade-in"><div class="alert-icon">📢</div><div class="alert-content"><span class="alert-tag">Important Notice</span><div class="alert-title">${n.title || ''}</div><div class="alert-sub">${n.description || ''}</div></div></div>`;
        }
      });

      alertArea.innerHTML = html;
    };

    window.BCA_DB.subscribe('holidays', list => { holidays = list || []; redraw(); });
    window.BCA_DB.subscribe('exams', list => { exams = list || []; redraw(); });
    window.BCA_DB.subscribe('notices', list => { notices = list || []; redraw(); });
  },

  async renderLiveStatus() {
    const currentContainer = document.getElementById('currentStatusCard');
    const nextContainer = document.getElementById('nextClassCard');

    if (!currentContainer || !nextContainer) {
      console.warn('BCA Buddy: Status card containers not found.');
      return;
    }

    try {
      // ------------------------------------------------------------
      // 1. Make sure timetable engine exists
      // ------------------------------------------------------------
      if (!window.BCA_TIMETABLE) {
        throw new Error('BCA_TIMETABLE is not loaded. Check timetable.js.');
      }

      // ------------------------------------------------------------
      // 2. Wait for timetable.json to load
      // ------------------------------------------------------------
      if (!window.BCA_TIMETABLE.data) {
        if (window.BCA_TIMETABLE.initPromise) {
          await window.BCA_TIMETABLE.initPromise;
        }

        // Extra fallback: load timetable directly if necessary
        if (!window.BCA_TIMETABLE.data) {
          const response = await fetch('./assets/data/timetable.json');

          if (!response.ok) {
            throw new Error(
              `Unable to load timetable.json (${response.status})`
            );
          }

          window.BCA_TIMETABLE.data = await response.json();
        }
      }

      // ------------------------------------------------------------
    // 3. Get logged-in user's batch safely (from memory or localStorage)
    // ------------------------------------------------------------
    let userBatch = 'Batch 1';

    try {
      // First check window.BCA_AUTH, then fallback directly to localStorage
      const user = (window.BCA_AUTH && typeof window.BCA_AUTH.getUser === 'function')
        ? window.BCA_AUTH.getUser()
        : JSON.parse(localStorage.getItem('bca_current_user') || '{}');

      if (user && user.batch) {
        userBatch = user.batch; // Will now properly be 'Batch 2' when logged in as Batch 2!
      }
    } catch (authError) {
      console.warn('Could not read user batch. Falling back to Batch 1.', authError);
    }

      // ------------------------------------------------------------
      // 4. Calculate live timetable status
      // ------------------------------------------------------------
      if (typeof window.BCA_TIMETABLE.calculateLiveStatus !== 'function') {
        throw new Error(
          'calculateLiveStatus() is not available in timetable.js.'
        );
      }

      const status = window.BCA_TIMETABLE.calculateLiveStatus(
        new Date(),
        userBatch
      );

      if (!status || !status.currentStatus) {
        throw new Error(
          'Timetable returned an empty currentStatus.'
        );
      }

      // ------------------------------------------------------------
      // 5. CURRENT STATUS CARD
      // ------------------------------------------------------------
      const cur = status.currentStatus;

      const isLive = ['Theory', 'Lab', 'Exam'].includes(cur.type);

      let currentPillText = 'Status';

      if (cur.type === 'Holiday') {
        currentPillText = 'College Holiday';
      } else if (isLive) {
        currentPillText = 'Active Now';
      } else if (cur.type === 'Before') {
        currentPillText = 'Starting Soon';
      } else if (cur.type === 'After') {
        currentPillText = 'Done for the day';
      } else {
        currentPillText = cur.type || 'Status';
      }

      currentContainer.innerHTML = `
        <div class="card-header-label">
          <span class="status-pill ${
            cur.isHoliday
              ? 'holiday'
              : isLive
                ? 'active-now'
                : 'upcoming'
          }">
            ${
              isLive
                ? '<span class="pulse-dot"></span> Active Now'
                : currentPillText
            }
          </span>

          <span style="font-size:.75rem; font-weight:700; color:var(--text-muted);">
            ${cur.timeRange || '-'}
          </span>
        </div>

        <h3>${cur.title || 'No class right now'}</h3>

        <div class="status-meta">
          ${
            cur.faculty && cur.faculty !== '-'
              ? `
                <div class="status-meta-row">
                  <span class="icon">👨‍🏫</span>
                  <span>
                    Faculty:
                    <span class="faculty-badge">${cur.faculty}</span>
                  </span>
                </div>
              `
              : `
                <span style="font-size:.84rem; color:var(--text-secondary);">
                  ${cur.subtitle || ''}
                </span>
              `
          }
        </div>
      `;

      // ------------------------------------------------------------
      // 6. NEXT CLASS CARD
      // ------------------------------------------------------------
      const nxt = status.nextClass;

      if (nxt) {
        nextContainer.innerHTML = `
          <div class="card-header-label">
            <span class="status-pill upcoming">
              Next Up
            </span>

            <span style="font-size:.75rem; font-weight:700; color:var(--text-muted);">
              ${nxt.timeRange || '-'}
            </span>
          </div>

          <h3>${nxt.title || 'No upcoming class'}</h3>

          <div class="status-meta">
            ${
              nxt.faculty && nxt.faculty !== '-'
                ? `
                  <div class="status-meta-row">
                    <span class="icon">👨‍🏫</span>
                    <span>
                      Faculty:
                      <span class="faculty-badge">${nxt.faculty}</span>
                    </span>
                  </div>
                `
                : `
                  <span style="font-size:.84rem; color:var(--text-secondary);">
                    ${nxt.subtitle || ''}
                  </span>
                `
            }
          </div>
        `;
      } else {
        nextContainer.innerHTML = `
          <div class="card-header-label">
            <span class="status-pill upcoming">
              Next Up
            </span>

            <span style="font-size:.75rem; font-weight:700; color:var(--text-muted);">
              -
            </span>
          </div>

          <h3>No upcoming class</h3>

          <div class="status-meta">
            <span style="font-size:.84rem; color:var(--text-secondary);">
              No more classes scheduled.
            </span>
          </div>
        `;
      }

    } catch (error) {

      // ------------------------------------------------------------
      // IMPORTANT: Never leave the cards blank
      // ------------------------------------------------------------
      console.error('BCA Buddy Live Status Error:', error);

      currentContainer.innerHTML = `
        <div class="card-header-label">
          <span class="status-pill upcoming">
            Status
          </span>

          <span style="font-size:.75rem; font-weight:700; color:var(--text-muted);">
            -
          </span>
        </div>

        <h3>Unable to load status</h3>

        <div class="status-meta">
          <span style="font-size:.84rem; color:var(--text-secondary);">
            Timetable is loading. Please refresh once.
          </span>
        </div>
      `;

      nextContainer.innerHTML = `
        <div class="card-header-label">
          <span class="status-pill upcoming">
            Next Up
          </span>

          <span style="font-size:.75rem; font-weight:700; color:var(--text-muted);">
            -
          </span>
        </div>

        <h3>Timetable unavailable</h3>

        <div class="status-meta">
          <span style="font-size:.84rem; color:var(--text-secondary);">
            Please refresh the page.
          </span>
        </div>
      `;
    }
  }
};

window.addEventListener('DOMContentLoaded', () => BCA_APP_MAIN.init());