# Ping! - Firestore data model

Spark (free) plan: no Cloud Functions. Protection comes from `firestore.rules`.

| Collection | Doc id | What it holds | Who can write |
|---|---|---|---|
| `users` | uid | name, firstName, lastName, studentNumber, section, email, username, role (`student`/`admin`), active, createdAt | student creates own profile; admin edits |
| `usernames` | username | `{ uid, email }` for login lookup | student creates own |
| `learningProgress` | uid | lesson1..5, quiz1..5, scores, missed (wrong question numbers), packets | own student |
| `achievements` | uid | `awarded` (award keys), `badges`, `days`, `streak`, `bestStreak`, `lastDay`, `dayStamp` | own student, validated by rules |
| `activityLogs` | auto id | `{ uid, type, meta, createdAt }` append only | own student |
| `labProjects` | auto id | saved lab projects: uid, name, description, experiment, completed, stateJson (workspace), versions (last 10 saves), createdAt, updatedAt | owner |
| `modules`, `packets`, `quizzes` | id | content managed by admins (next updates) | admin |
| `quizAttempts` | auto id | every finished exam: quiz, level, score, pct, passed, seconds, items (question id, answer, correct) | own student, create only |
| `attemptStates` | `uid_quiz_level` | attempts used in the current window and the break start | own student, validated by rules |
| `appSettings` | id | app-wide settings | admin |
| `adminLogs` | auto id | admin audit trail | admin, create only |

## XP, levels and streaks
- XP is **calculated**, not stored: sum of points of every award key + 5 per active day.
- Award keys: `packet_done:<id>` for the 14 packets (10 each), `activity_packetflow` (15), `module_read:1..5` (20, when all packets of a module are done), `quiz_pass:1..5` (50, beginner exam), `quiz_pass_i:1..5` (30, intermediate), `quiz_pass_a:1..5` (50, advanced), `quiz_perfect:1..5` (30), `lab_ping` (15), `lab_network` (25), `lab_ex1` (30), `lab_ex2` (40), `lab_ex3` (50).
- Level = 1 + floor(sqrt(XP / 60)). Level 2 = 60 XP, 3 = 240, 4 = 540, 5 = 960.
- Rules accept only these keys, never remove an award, and allow one new active day per 20 hours (server clock).
- The same numbers live in `src/lib/gamification.js` (app) and `firestore.rules` (server). Change both together.

## Admins
An admin needs both: `users/{uid}.role` is `admin`, and the sign-in email is listed in `appSettings/adminAllowlist` (field `emails`). Students cannot set either, so developers add them by hand in the Firebase console (see SETUP.md). Admins sign in with email and password. The allowlist cannot be edited from the app.

## Known limits on the free plan
- A determined student could still claim an award they did not truly earn (for example `quiz_pass:3`), but the total XP is capped by the fixed list above and cannot be inflated.
- Real server-side grading needs Cloud Functions (Blaze plan). Not used here.

## Learning packets (update 2)
- Each module is split into packets (`src/data/packets.js`): a few lesson cards plus one knowledge check (multiple choice, true or false, scenario, or type the answer).
- `learningProgress.packets` holds, per packet: `done`, `opens` (how often it was opened) and `misses` (wrong answers on its check). `learningProgress.last` is where the student left off.
- A module is done when all its packets are done. That sets `lessonN`, which unlocks Quiz N and Module N+1.
- "Recommended for you" uses only this data: packets missed twice or more, quizzes below 70%, packets started but not finished, and the next packet in order.

## Exams (update 4)
- Question bank: `src/data/questionBank.js`, 10 questions for each module and difficulty (150 in total) in five types: multiple choice, true or false, identification, scenario and application.
- Each exam has exactly 10 questions: mostly the chosen module and difficulty, plus questions the student missed before, one or two stretch questions and review questions from earlier modules. Options are shuffled.
- Timer: Beginner 15 min, Intermediate 12 min, Advanced 10 min. The exam is saved on the device, so closing the app does not stop the clock or give a free retry.
- Difficulty unlocks: Intermediate needs a pass on Beginner, Advanced needs a pass on Intermediate (pass = the quiz's `passPercent`, 60%).
- **Attempt limit** (`attemptStates`): 3 attempts per 2 hours for each quiz and difficulty. The 3rd attempt starts a 30-minute break. The attempt is counted when the exam starts, and `firestore.rules` checks it with the server clock.
- `learningProgress.levels` = best % per quiz and difficulty. `learningProgress.qmiss` = questions still needing practice (they return in later exams).
- Daily challenge: 3 quick questions from finished modules. 2 correct = +15 XP, once per day. Stored as `achievements.challenges`, `challengeDay` and `challengeStamp` (one more allowed every 20 hours).

## Known limits (free plan)
- Scores are sent by the app. The rules cap the attempts, the number of questions and the score range, but cannot recheck every answer. Real server-side grading needs Cloud Functions.

## Lab (update 5)
- Workspace is 1400 x 1000 units. Pinch to zoom (50% to 220%), drag empty space to pan, or use the + / - / fit buttons. Dragging devices works at any zoom.
- Undo and redo keep the last 60 steps (add, delete, cable, move, config, CLI changes, reset). Reset can be undone.
- A saved project keeps the whole workspace (`stateJson`: devices with their settings, cables, name counters). Each save adds a version (the last 10 are kept); old versions can be restored. Projects can be reopened, duplicated, renamed and deleted. Limit: 20 projects per student.
- Experiments (`src/data/labs.js`): First ping (beginner), Two networks one router (intermediate), Fix the broken network (advanced). Each step is checked from the real workspace, with a hint on demand. Finishing gives XP and badges (Experimenter, Lab Master).
- A successful ping gives `lab_ping`. A ping that crosses a switch or router gives `lab_network`.

## Admin dashboard (update 6)
- Overview, Users, Activity and Audit tabs in the Admin tab, plus a profile screen for each student.
- One read per collection when the dashboard opens (cached for 60 seconds, refresh button on top). Newest 500 exam results, 400 activity records, 300 lab projects and 100 audit entries are loaded to keep Firestore reads low.
- `users.lastLogin` and an `activityLogs` record of type `login` are written at every sign-in.
- Failed operations (saving stats, an exam or a lab project) are logged as `activityLogs` type `error` with only the place and an error code, never personal data.
- `adminLogs` (append only): every admin action (activate, deactivate, section change, password reset, delete) with the admin's id and email, the target user and the time. Nobody can edit or delete these.
- Suspicious activity signals (in `src/lib/adminData.js`, `LIMITS`): 8+ exam attempts in 24 hours, a 90%+ exam finished in under 45 seconds, 5+ failed operations. They are hints for an admin to look at, not proof.
- Admin screens never show passwords. Student number and email are visible to admins only.
