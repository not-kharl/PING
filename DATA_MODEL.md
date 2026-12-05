# Ping! - Firestore data model

Spark (free) plan: no Cloud Functions. Protection comes from `firestore.rules`.

| Collection | Doc id | What it holds | Who can write |
|---|---|---|---|
| `users` | uid | name, firstName, lastName, studentNumber, section, email, username, role (`student`/`admin`), active, createdAt | student creates own profile; admin edits |
| `usernames` | username | `{ uid, email }` for login lookup | student creates own |
| `learningProgress` | uid | lesson1..5, quiz1..5, scores, missed (wrong question numbers), packets | own student |
| `achievements` | uid | `awarded` (award keys), `badges`, `days`, `streak`, `bestStreak`, `lastDay`, `dayStamp` | own student, validated by rules |
| `activityLogs` | auto id | `{ uid, type, meta, createdAt }` append only | own student |
| `labProjects` | auto id | saved lab projects (next update) | owner |
| `modules`, `packets`, `quizzes` | id | content managed by admins (next updates) | admin |
| `quizAttempts` | auto id | exam attempts (quiz update) | own student, create only |
| `appSettings` | id | app-wide settings | admin |
| `adminLogs` | auto id | admin audit trail | admin, create only |

## XP, levels and streaks
- XP is **calculated**, not stored: sum of points of every award key + 5 per active day.
- Award keys: `packet_done:<id>` for the 14 packets (10 each), `activity_packetflow` (15), `module_read:1..5` (20, when all packets of a module are done), `quiz_pass:1..5` (50), `quiz_perfect:1..5` (30), `lab_ping` (15), `lab_network` (25).
- Level = 1 + floor(sqrt(XP / 60)). Level 2 = 60 XP, 3 = 240, 4 = 540, 5 = 960.
- Rules accept only these keys, never remove an award, and allow one new active day per 20 hours (server clock).
- The same numbers live in `src/lib/gamification.js` (app) and `firestore.rules` (server). Change both together.

## Admins
An admin is a user whose `users/{uid}.role` is `admin`. Students cannot set this, so developers add it by hand in the Firebase console (see SETUP.md). Admins sign in with email and password.

## Known limits on the free plan
- A determined student could still claim an award they did not truly earn (for example `quiz_pass:3`), but the total XP is capped by the fixed list above and cannot be inflated.
- Real server-side grading needs Cloud Functions (Blaze plan). Not used here.

## Learning packets (update 2)
- Each module is split into packets (`src/data/packets.js`): a few lesson cards plus one knowledge check (multiple choice, true or false, scenario, or type the answer).
- `learningProgress.packets` holds, per packet: `done`, `opens` (how often it was opened) and `misses` (wrong answers on its check). `learningProgress.last` is where the student left off.
- A module is done when all its packets are done. That sets `lessonN`, which unlocks Quiz N and Module N+1.
- "Recommended for you" uses only this data: packets missed twice or more, quizzes below 70%, packets started but not finished, and the next packet in order.
