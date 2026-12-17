// BCA Buddy — Firebase data layer
// Firestore is the shared source of truth. localStorage is only a cache/offline fallback.

const firebaseConfig = {
  apiKey: "AIzaSyAISw1flGFO3KRDPU_SA02uruKYx24cjo0",
  authDomain: "bca-buddy-mysuru.firebaseapp.com",
  projectId: "bca-buddy-mysuru",
  storageBucket: "bca-buddy-mysuru.firebasestorage.app",
  messagingSenderId: "671054584559",
  appId: "1:671054584559:web:c38a6c2a8a57c20f8ad91a"
};

window.BCA_APP = window.BCA_APP || {
  // Add your Firebase Web Push certificate public key here before production.
  vapidKey: 'REPLACE_WITH_FIREBASE_WEB_PUSH_PUBLIC_KEY',
  firebaseReady: false,
  isMockMode: true,
  auth: null,
  db: null,
  messaging: null
};

async function initFirebase() {
  try {
    if (typeof firebase === 'undefined' || !firebase.initializeApp) {
      throw new Error('Firebase SDK not loaded');
    }

    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

    window.BCA_APP.auth = firebase.auth();
    window.BCA_APP.db = firebase.firestore();
    window.BCA_APP.firebaseReady = true;
    window.BCA_APP.isMockMode = false;

    // Keep the same anonymous Firebase identity across refreshes for students.
    // Staff accounts are replaced by a custom-token identity during staff login.
    if (!window.BCA_APP.auth.currentUser) {
      try {
        await window.BCA_APP.auth.signInAnonymously();
      } catch (e) {
        console.warn('Anonymous sign-in unavailable:', e.message);
      }
    }
  } catch (err) {
    console.warn('Firebase unavailable; local cache mode:', err.message);
    window.BCA_APP.firebaseReady = false;
    window.BCA_APP.isMockMode = true;
  }
}

const parseCache = (key, fallback = []) => {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
  catch { return fallback; }
};

window.BCA_DB = {
  subscribe(collectionName, callback) {
    const cached = parseCache(`bca_${collectionName}`, []);
    callback(cached);

    if (!window.BCA_APP.firebaseReady || !window.BCA_APP.db) {
      const localHandler = () => callback(parseCache(`bca_${collectionName}`, []));
      window.addEventListener('bca_data_changed', localHandler);
      window.addEventListener('storage', localHandler);
      return () => {
        window.removeEventListener('bca_data_changed', localHandler);
        window.removeEventListener('storage', localHandler);
      };
    }

    let query = window.BCA_APP.db.collection(collectionName);
    if (collectionName !== 'users') query = query.orderBy('createdAt', 'desc');
    else query = query.orderBy('createdAt', 'desc');

    return query.onSnapshot(snapshot => {
      const items = [];
      snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
      localStorage.setItem(`bca_${collectionName}`, JSON.stringify(items));
      callback(items);
      window.dispatchEvent(new CustomEvent('bca_data_changed', { detail: { collectionName, items } }));
    }, err => {
      console.warn(`Firestore subscription error (${collectionName}):`, err.message);
      callback(parseCache(`bca_${collectionName}`, []));
    });
  },

  async add(collectionName, itemData) {
    const data = { ...itemData, createdAt: itemData.createdAt || new Date().toISOString() };

    if (window.BCA_APP.firebaseReady && window.BCA_APP.db) {
      const ref = await window.BCA_APP.db.collection(collectionName).add(data);
      return ref.id;
    }

    const id = `${collectionName}_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
    const list = parseCache(`bca_${collectionName}`, []);
    localStorage.setItem(`bca_${collectionName}`, JSON.stringify([{ id, ...data }, ...list]));
    window.dispatchEvent(new Event('bca_data_changed'));
    return id;
  },

  async update(collectionName, id, updates) {
    if (window.BCA_APP.firebaseReady && window.BCA_APP.db) {
      await window.BCA_APP.db.collection(collectionName).doc(id).update(updates);
      return;
    }
    const list = parseCache(`bca_${collectionName}`, []);
    localStorage.setItem(`bca_${collectionName}`, JSON.stringify(
      list.map(item => item.id === id ? { ...item, ...updates } : item)
    ));
    window.dispatchEvent(new Event('bca_data_changed'));
  },

  async delete(collectionName, id) {
    if (window.BCA_APP.firebaseReady && window.BCA_APP.db) {
      await window.BCA_APP.db.collection(collectionName).doc(id).delete();
      return;
    }
    const list = parseCache(`bca_${collectionName}`, []);
    localStorage.setItem(`bca_${collectionName}`, JSON.stringify(list.filter(i => i.id !== id)));
    window.dispatchEvent(new Event('bca_data_changed'));
  },

  async upsertCurrentUser(user) {
    const profile = {
      name: user.name,
      batch: user.batch,
      semester: 'V Semester',
      section: 'Section A',
      role: user.role,
      crGroup: user.crGroup || null,
      active: true,
      createdAt: user.createdAt || new Date().toISOString()
    };

    const list = parseCache('bca_users', []);
    const next = [...list.filter(u => u.uid !== user.uid), { uid: user.uid, ...profile }];
    localStorage.setItem('bca_users', JSON.stringify(next));

    if (window.BCA_APP.firebaseReady && window.BCA_APP.db && user.uid) {
      await window.BCA_APP.db.collection('users').doc(user.uid).set(profile, { merge: true });
    }
  },

  getTodos(uid, callback) {
    const key = `bca_todos_${uid}`;
    const cached = parseCache(key, []);
    callback(cached);

    if (window.BCA_APP.firebaseReady && window.BCA_APP.db && uid) {
      return window.BCA_APP.db.collection('users').doc(uid).collection('todos')
        .orderBy('createdAt', 'desc')
        .onSnapshot(snapshot => {
          const list = [];
          snapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() }));
          localStorage.setItem(key, JSON.stringify(list));
          callback(list);
        }, () => callback(parseCache(key, [])));
    }

    const handler = () => callback(parseCache(key, []));
    window.addEventListener('bca_todo_changed', handler);
    return () => window.removeEventListener('bca_todo_changed', handler);
  },

  async addTodo(uid, todoData) {
    const data = {
      ...todoData,
      uid,
      createdAt: new Date().toISOString(),
      completed: false
    };

    if (window.BCA_APP.firebaseReady && window.BCA_APP.db) {
      const ref = await window.BCA_APP.db.collection('users').doc(uid).collection('todos').add(data);
      return ref.id;
    }

    const key = `bca_todos_${uid}`;
    const id = `todo_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
    const list = parseCache(key, []);
    localStorage.setItem(key, JSON.stringify([{ id, ...data }, ...list]));
    window.dispatchEvent(new Event('bca_todo_changed'));
    return id;
  },

  async toggleTodo(uid, id, completed) {
    if (window.BCA_APP.firebaseReady && window.BCA_APP.db) {
      await window.BCA_APP.db.collection('users').doc(uid).collection('todos').doc(id).update({ completed });
      return;
    }
    const key = `bca_todos_${uid}`;
    const list = parseCache(key, []);
    localStorage.setItem(key, JSON.stringify(list.map(t => t.id === id ? { ...t, completed } : t)));
    window.dispatchEvent(new Event('bca_todo_changed'));
  },

  async deleteTodo(uid, id) {
    if (window.BCA_APP.firebaseReady && window.BCA_APP.db) {
      await window.BCA_APP.db.collection('users').doc(uid).collection('todos').doc(id).delete();
      return;
    }
    const key = `bca_todos_${uid}`;
    const list = parseCache(key, []);
    localStorage.setItem(key, JSON.stringify(list.filter(t => t.id !== id)));
    window.dispatchEvent(new Event('bca_todo_changed'));
  }
};

window.BCA_APP.ready = initFirebase();
