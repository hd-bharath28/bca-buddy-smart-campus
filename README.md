# BCA Buddy — SDC Mysuru (V Semester, Section A)

Free-plan Firebase version for the public BCA Section A class.

## Important: Firebase Spark plan

This version does NOT use:
- Firebase Cloud Functions
- Google Secret Manager
- Blaze/pay-as-you-go
- Firebase Cloud Messaging server sending

It uses Firebase Authentication, Firestore and Hosting.

## Authentication

### Students
Students use Anonymous Authentication. Their profile is saved in Firestore under their Firebase UID.

### Staff
There are three pre-created Firebase Authentication accounts:
- CR1 — boys' CR
- CR2 — girls' CR
- Admin

The staff passcodes are the passwords of those Firebase Auth accounts. They are never written into HTML, JavaScript, Firestore rules, or this repository.

The public login page internally selects the correct staff Auth account. For CR login, it tries CR1 and CR2 and identifies the account after Firebase validates the password.

## One-time Firebase setup

1. Open Firebase Console for `bca-buddy-mysuru`.
2. Authentication → Sign-in method:
   - Enable Anonymous.
   - Enable Email/Password.
3. Authentication → Users → Add user:
   - `cr1@bca-buddy-mysuru.web.app`
   - `cr2@bca-buddy-mysuru.web.app`
   - `admin@bca-buddy-mysuru.web.app`
4. Set the three passwords to the private CR1, CR2 and Admin codes.
5. Do not share or commit those passwords.

The rules identify the three staff accounts by their Firebase Auth email addresses. Those email addresses are identifiers, not passwords.

## Deploy

From the project root:

```bash
firebase use
firebase deploy --only firestore
firebase deploy --only hosting
```

No `firebase functions:*` command is needed.

## Notifications

Unread badges are calculated from Firestore content and the user's per-account read state.

Opening Homework, Study Notes, Notices or Exams marks the entire category as read, so the badge is cleared without clicking individual cards.

When the app is open on a supported browser and notification permission is granted, Firestore realtime listeners can display a system notification for new posts. The author is excluded.

Because this is a Spark/free client-only architecture, fully automatic background push while every browser/device is completely closed cannot be guaranteed. A true server-sent background push system requires a push sender such as Cloud Functions or another server.

## Roles

### Student
- No management panel.
- Receives badges/notifications for posts.
- Batch-specific timetable.
- Private ToDo persists in Firestore.

### CR1 / CR2
- CR Panel only.
- Can publish/delete academic content.
- CR1 posts notify students, CR2 and Admin, but not CR1.
- CR2 posts notify students, CR1 and Admin, but not CR2.

### Admin
- Admin Panel only.
- Can publish/delete academic content.
- Admin posts notify students and both CRs, but not Admin.

## Study Notes

Structure:

Theory:
`Subject → Unit 1 / Unit 2 / Unit 3 / Unit 4 → File`

Labs:
`Lab Subject → Part A / Part B → File`

CR/Admin can upload links, rename files/topics and delete files.

## Exams

The exam builder requires all six theory subjects:
1. Network Security
2. Computer Graphics & Multimedia
3. Enterprise Resource Planning
4. Fundamentals of Artificial Intelligence
5. Design and Analysis of Algorithms
6. Blockchain Technology

Labs are not included in the exam timetable builder.

## Data

Academic data is stored in Firestore:
- `homework`
- `notes`
- `notices`
- `exams`
- `holidays`

User-specific data:
- `users/{uid}`
- `users/{uid}/todos`
- `users/{uid}/readStates`

Static timetable/subject information is under `public/assets/data/`.

## Security note

Do not put staff passwords/codes into public source code. Do not paste them into GitHub, README files, screenshots or chat messages.
