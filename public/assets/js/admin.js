// BCA Buddy — CR/Admin publishing and deletion controls

const BCA_ADMIN = {
  _baseData(extra = {}) {
    const user = BCA_AUTH.getUser();
    return {
      ...extra,
      authorUid: user?.uid || null,
      authorName: user?.name || 'BCA Buddy',
      authorRole: user?.role || 'Student',
      crGroup: user?.crGroup || null,
      audienceRoles: user?.role === 'Admin'
        ? ['Student', 'CR']
        : user?.role === 'CR'
          ? ['Student', 'CR', 'Admin']
          : []
    };
  },

  async _create(collection, data, label) {
    if (!BCA_AUTH.canEditAcademic()) {
      BCA_UI.showToast('Permission denied. Only CR and Admin can publish.', 'danger');
      return null;
    }
    try {
      const id = await window.BCA_DB.add(collection, this._baseData(data));
      BCA_UI.showToast(`${label} published successfully!`, 'success');
      return id;
    } catch (e) {
      BCA_UI.showToast(`Error saving ${label.toLowerCase()}: ${e.message}`, 'danger');
      return null;
    }
  },

  createHomework(data) { return this._create('homework', data, 'Homework'); },
  createNotice(data) { return this._create('notices', data, 'Notice'); },
  createNote(data) { return this._create('notes', data, 'Study note'); },
  createExam(data) { return this._create('exams', data, 'Exam schedule'); },
  createHoliday(data) { return this._create('holidays', data, 'Holiday'); },

  async deleteItem(collection, id) {
    if (!BCA_AUTH.canEditAcademic()) {
      BCA_UI.showToast('Permission denied.', 'danger');
      return;
    }
    if (!id) return;
    if (!confirm('Delete this item permanently?')) return;

    try {
      await window.BCA_DB.delete(collection, id);
      BCA_UI.showToast('Deleted successfully.', 'success');
    } catch (e) {
      BCA_UI.showToast('Delete failed: ' + e.message, 'danger');
    }
  },

  async renameNote(id, currentTitle) {
    if (!BCA_AUTH.canEditAcademic()) return;
    const title = prompt('Enter the new file/topic name:', currentTitle || '');
    if (title === null) return;
    const clean = title.trim();
    if (!clean) {
      BCA_UI.showToast('Name cannot be empty.', 'warning');
      return;
    }
    try {
      await window.BCA_DB.update('notes', id, { title: clean });
      BCA_UI.showToast('File renamed.', 'success');
    } catch (e) {
      BCA_UI.showToast('Rename failed: ' + e.message, 'danger');
    }
  }
};

window.BCA_ADMIN = BCA_ADMIN;
