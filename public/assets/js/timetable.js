// ==========================================================================
// BCA BUDDY — DYNAMIC TIMETABLE ENGINE & STATUS CALCULATOR
// Seshadripuram Degree College, Mysuru | V Sem Sec A (Odd Sem 2026-27)
// ==========================================================================

const BCA_TIMETABLE = {
  data: null,
  subjects: null,
  holidays: [],
  exams: [],
  initPromise: null,

  init: function() {
    this.initPromise = Promise.all([
      fetch('./assets/data/timetable.json').then(r => r.json()),
      fetch('./assets/data/subjects.json').then(r => r.json()).catch(() => [])
    ]).then(([tt, subj]) => {
      BCA_TIMETABLE.data = tt;
      BCA_TIMETABLE.subjects = subj;
      window.dispatchEvent(new Event('bca_status_refresh'));
      return tt;
    }).catch(e => {
      console.warn('Timetable loading warning:', e);
    });

    if (window.BCA_DB) {
      window.BCA_DB.subscribe('holidays', (items) => {
        BCA_TIMETABLE.holidays = items || [];
        window.dispatchEvent(new Event('bca_status_refresh'));
      });

      window.BCA_DB.subscribe('exams', (items) => {
        BCA_TIMETABLE.exams = items || [];
        window.dispatchEvent(new Event('bca_status_refresh'));
      });
    }

    return this.initPromise;
  },

  format12Hour: (time24) => {
    if (!time24 || typeof time24 !== 'string') return '';
    const [h, m] = time24.split(':').map(Number);
    if (isNaN(h)) return time24;
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    const paddedM = String(m).padStart(2, '0');
    return `${String(hour12).padStart(2, '0')}:${paddedM} ${period}`;
  },

  getHolidayForDate: (dateObj) => {
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    return BCA_TIMETABLE.holidays.find(h => h.date === dateStr);
  },

  getExamsForDate: (dateObj) => {
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    return BCA_TIMETABLE.exams.filter(e => e.date === dateStr);
  },

  getDaySchedule: (dayName, userBatch = 'Batch 1') => {
    if (!BCA_TIMETABLE.data || !BCA_TIMETABLE.data[dayName]) return [];
    return BCA_TIMETABLE.data[dayName].map(slot => {
      if (slot.isLab && slot.batches) {
        const batchInfo = slot.batches[userBatch] || slot.batches['Batch 1'];
        return {
          ...slot,
          subject: `${batchInfo.subject} (${userBatch})`,
          faculty: batchInfo.faculty,
          facultyShort: batchInfo.facultyShort
        };
      }
      return slot;
    });
  },

  calculateLiveStatus: (currentDate = new Date(), userBatch = 'Batch 1') => {
    // 1. Holiday Override
    const holiday = BCA_TIMETABLE.getHolidayForDate(currentDate);
    if (holiday) {
      return {
        isHoliday: true,
        currentStatus: {
          title: 'College Holiday',
          subtitle: holiday.title || 'Holiday',
          timeRange: 'All Day',
          faculty: '-',
          type: 'Holiday',
          isHoliday: true
        },
        nextClass: {
          title: 'No Classes Today',
          subtitle: 'Enjoy your holiday!',
          timeRange: '-',
          faculty: '-'
        }
      };
    }

    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayName = days[currentDate.getDay()];

    // 2. Sunday Check
    if (dayName === 'Sunday') {
      return {
        isSunday: true,
        currentStatus: {
          title: 'Sunday — College Closed',
          subtitle: 'No regular classes scheduled',
          timeRange: 'All Day',
          faculty: '-',
          type: 'Weekend'
        },
        nextClass: {
          title: 'Classes Resume Monday',
          subtitle: '09:00 AM — Network Security',
          timeRange: '09:00 AM – 10:00 AM',
          faculty: 'Mr. Tejaswi S'
        }
      };
    }

    const schedule = BCA_TIMETABLE.getDaySchedule(dayName, userBatch);
    const currentMinutes = currentDate.getHours() * 60 + currentDate.getMinutes();

    const toMins = (tStr) => {
      const [h, m] = tStr.split(':').map(Number);
      return h * 60 + m;
    };

    // 3. Exam Priority Check
    const examsToday = BCA_TIMETABLE.getExamsForDate(currentDate);
    let activeExam = null;
    let upcomingExam = null;

    for (let ex of examsToday) {
      const startMins = toMins(ex.startTime);
      const endMins = toMins(ex.endTime);
      if (currentMinutes >= startMins && currentMinutes < endMins) {
        activeExam = ex;
        break;
      } else if (currentMinutes < startMins) {
        if (!upcomingExam || startMins < toMins(upcomingExam.startTime)) {
          upcomingExam = ex;
        }
      }
    }

    if (activeExam) {
      return {
        isExam: true,
        currentStatus: {
          title: `📝 ${activeExam.examType || 'Exam'}: ${activeExam.subject}`,
          subtitle: activeExam.subject,
          timeRange: `${BCA_TIMETABLE.format12Hour(activeExam.startTime)} – ${BCA_TIMETABLE.format12Hour(activeExam.endTime)}`,
          faculty: 'Examination Session',
          type: 'Exam'
        },
        nextClass: upcomingExam ? {
          title: `📝 ${upcomingExam.examType}: ${upcomingExam.subject}`,
          subtitle: 'Next Exam Today',
          timeRange: `${BCA_TIMETABLE.format12Hour(upcomingExam.startTime)} – ${BCA_TIMETABLE.format12Hour(upcomingExam.endTime)}`,
          faculty: '-'
        } : {
          title: 'Regular Timetable Resumes After Exam',
          subtitle: 'Check timetable for afternoon slots',
          timeRange: '-',
          faculty: '-'
        }
      };
    }

    // 4. Regular Timetable Evaluation
    let currentSlot = null;
    let nextSlot = null;

    for (let i = 0; i < schedule.length; i++) {
      const slot = schedule[i];
      const startMins = toMins(slot.startTime);
      const endMins = toMins(slot.endTime);

      if (currentMinutes >= startMins && currentMinutes < endMins) {
        currentSlot = slot;
        nextSlot = schedule[i + 1] || null;
        break;
      } else if (currentMinutes < startMins) {
        if (!nextSlot) nextSlot = slot;
      }
    }

    let currentStatusObj = null;
    if (currentSlot) {
      currentStatusObj = {
        title: currentSlot.subject,
        subtitle: currentSlot.type,
        timeRange: `${BCA_TIMETABLE.format12Hour(currentSlot.startTime)} – ${BCA_TIMETABLE.format12Hour(currentSlot.endTime)}`,
        faculty: currentSlot.faculty,
        type: currentSlot.type
      };
    } else if (schedule.length > 0 && currentMinutes < toMins(schedule[0].startTime)) {
      currentStatusObj = {
        title: 'No class right now',
        subtitle: 'Classes begin soon',
        timeRange: `Starts at ${BCA_TIMETABLE.format12Hour(schedule[0].startTime)}`,
        faculty: '-',
        type: 'Before'
      };
    } else {
      currentStatusObj = {
        title: 'No more classes today',
        subtitle: 'College hours concluded',
        timeRange: 'Done for the day',
        faculty: '-',
        type: 'After'
      };
    }

    let nextClassObj = null;
    if (nextSlot) {
      nextClassObj = {
        title: nextSlot.subject,
        subtitle: nextSlot.type,
        timeRange: `${BCA_TIMETABLE.format12Hour(nextSlot.startTime)} – ${BCA_TIMETABLE.format12Hour(nextSlot.endTime)}`,
        faculty: nextSlot.faculty
      };
    } else {
      nextClassObj = {
        title: 'No more classes today',
        subtitle: 'See you tomorrow!',
        timeRange: '-',
        faculty: '-'
      };
    }

    return {
      currentStatus: currentStatusObj,
      nextClass: nextClassObj
    };
  }
};

window.BCA_TIMETABLE = BCA_TIMETABLE;
BCA_TIMETABLE.init();