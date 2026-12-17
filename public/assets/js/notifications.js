// ==========================================================================
// BCA BUDDY — REALTIME NOTIFICATIONS & UNREAD BADGES ENGINE
// Seshadripuram Degree College, Mysuru | V Sem Sec A
// ==========================================================================

const BCA_NOTIFICATIONS = {
  unreadCounts: { homework: 0, notice: 0, notes: 0, exams: 0, total: 0 },
  _contentUnsubs: [],
  _initializedFeeds: new Set(),
  _seenDocs: new Set(),

  _readKey() {
    const uid = BCA_AUTH.getUser()?.uid;
    return uid ? `bca_read_${uid}` : null;
  },

  _readMap() {
    const key = this._readKey();
    if (!key) return {};
    try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {}; }
  },

  _saveReadMap(map) {
    const key = this._readKey();
    if (key) localStorage.setItem(key, JSON.stringify(map));
  },

  // Author suppression: The creator NEVER receives a notification or badge for their own post
  _audienceIncludes(item, user) {
    if (!user || !item) return false;
    if (item.authorUid && item.authorUid === user.uid) return false;
    if (item.authorName && item.authorName === user.name && item.authorRole === user.role) return false;
    return true;
  },

  markCategoryRead(category, list = null) {
    const user = BCA_AUTH.getUser();
    if (!user) return;

    const collection = category === 'notice' ? 'notices' : category;
    const source = list || this._getCachedList(collection);
    const read = this._readMap();

    source
      .filter(item => item && item.id)
      .forEach(item => { read[item.id] = true; });

    this._saveReadMap(read);
    this.recalculateCounts();
  },

  recalculateCounts() {
    const user = BCA_AUTH.getUser();
    if (!user) {
      this.unreadCounts = { homework: 0, notice: 0, notes: 0, exams: 0, total: 0 };
      this.updateBadgeUI();
      return;
    }

    const read = this._readMap();
    const counts = {};

    for (const [category, collection] of Object.entries({
      homework: 'homework',
      notice: 'notices',
      notes: 'notes',
      exams: 'exams'
    })) {
      const list = this._getCachedList(collection);
      counts[category] = list.filter(item =>
        item?.id &&
        this._audienceIncludes(item, user) &&
        !read[item.id]
      ).length;
    }

    counts.total = counts.homework + counts.notice + counts.notes + counts.exams;
    this.unreadCounts = counts;
    this.updateBadgeUI();
  },

  _getCachedList(collection) {
    try {
      return JSON.parse(localStorage.getItem(`bca_${collection}`) || '[]');
    } catch {
      return [];
    }
  },

  updateBadgeUI() {
    const c = this.unreadCounts;
    const set = (selector, count) => {
      document.querySelectorAll(selector).forEach(el => {
        el.textContent = count > 0 ? count : '';
        el.style.display = count > 0 ? 'inline-flex' : 'none';
      });
    };

    set('.badge-hw', c.homework);
    set('.badge-notice', c.notice);
    set('.badge-notes', c.notes);
    set('.badge-exams', c.exams);
    set('.badge-total', c.total);
  },

  async requestPermission() {
    if (!('Notification' in window)) return;
    const p = await Notification.requestPermission();
    if (p === 'granted' && window.BCA_UI) {
      BCA_UI.showToast('Notifications enabled! 🔔', 'success');
    }
  },

  async sendNotification(title, body, url = './index.html') {
    // 1. Instant in-app visual popup banner
    if (window.BCA_UI?.showToast) {
      BCA_UI.showToast(`${title}: ${body}`, 'info');
    }

    // 2. System notification (Desktop & Mobile)
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    try {
      const reg = await navigator.serviceWorker?.ready;
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: './assets/images/college/sdc-logo.png',
          badge: './assets/images/app-icon.svg',
          data: { url }
        });
        return;
      }
    } catch {}

    try {
      const n = new Notification(title, {
        body,
        icon: './assets/images/college/sdc-logo.png'
      });
      n.onclick = () => {
        window.focus();
        if (url) window.location.href = url;
      };
    } catch {}
  },

  startRealtimeNotifications() {
    if (!window.BCA_APP?.firebaseReady || !window.BCA_APP?.db) return;

    const user = BCA_AUTH.getUser();
    if (!user || this._contentUnsubs.length) return;

    const collections = [
      ['homework', '📝 New Homework Posted', './homework.html'],
      ['notes', '📚 New Study Notes Uploaded', './notes.html'],
      ['notices', '📢 New Notice Published', './announcements.html'],
      ['exams', '🎯 Exam Timetable Updated', './exams.html']
    ];

    collections.forEach(([collection, title, url]) => {
      const unsubscribe = window.BCA_APP.db.collection(collection)
        .orderBy('createdAt', 'desc')
        .limit(30)
        .onSnapshot(snapshot => {
          const firstLoad = !this._initializedFeeds.has(collection);
          const items = [];

          snapshot.forEach(doc => {
            items.push({ id: doc.id, ...doc.data() });
          });

          // Sync incoming documents to local cache immediately
          localStorage.setItem(`bca_${collection}`, JSON.stringify(items));

          snapshot.docChanges().forEach(change => {
            if (change.type !== 'added') return;

            const data = change.doc.data();
            const id = `${collection}:${change.doc.id}`;

            if (this._seenDocs.has(id)) return;
            this._seenDocs.add(id);

            if (firstLoad) return;
            // Suppress alert for the author
            if (!this._audienceIncludes(data, user)) return;

            const subject = data.subject ? ` — ${data.subject}` : '';
            const body = data.title || data.examType || `${collection} updated${subject}`;

            this.sendNotification(title, body, url);
          });

          this._initializedFeeds.add(collection);
          this.recalculateCounts();
        }, err => {
          console.warn(`Feed listener warning (${collection}):`, err.message);
        });

      this._contentUnsubs.push(unsubscribe);
    });
  },

  stopRealtimeNotifications() {
    this._contentUnsubs.forEach(unsub => {
      try { unsub(); } catch {}
    });
    this._contentUnsubs = [];
    this._initializedFeeds.clear();
    this._seenDocs.clear();
  }
};

window.BCA_NOTIFICATIONS = BCA_NOTIFICATIONS;

window.addEventListener('bca_data_changed', () => {
  BCA_NOTIFICATIONS.recalculateCounts();
});

window.addEventListener('bca_auth_state', () => {
  BCA_NOTIFICATIONS.stopRealtimeNotifications();
  BCA_NOTIFICATIONS.recalculateCounts();
  BCA_NOTIFICATIONS.startRealtimeNotifications();
});

window.addEventListener('DOMContentLoaded', () => {
  BCA_NOTIFICATIONS.recalculateCounts();
  BCA_NOTIFICATIONS.startRealtimeNotifications();
});