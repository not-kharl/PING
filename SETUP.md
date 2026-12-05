# Ping! - Setup guide

## 1. Run the app (Local mode - no setup)
```
npm install
npx expo start
```
Default admin: `admin` / `admin123`. **Log in, open Profile > Edit profile > Change password and change it right away.**

## 2. Turn on Cloud mode (Firebase) - shared users, progress and admin analytics
1. https://console.firebase.google.com > **Add project**.
2. **Project settings > Your apps > Web (</>)** > register app > copy the `firebaseConfig` object.
3. Paste it in `src/config/firebaseConfig.js` (replace `null`).
4. **Build > Authentication > Sign-in method** > enable **Email/Password**.
5. **Build > Firestore Database** > Create database > **Rules** tab > paste the contents of `firestore.rules` > Publish.
6. In the project folder run: `npx expo install firebase`
7. Restart: `npx expo start -c`

### Make your first admin (one time)
1. Firebase console > Authentication > **Add user** (email + password). Copy the **User UID**.
2. Firestore > start collection **users** > Document ID = that UID, fields:
   `username` (string, e.g. admin), `name` (string), `email` (string), `role` = `admin`, `active` = true, `section` = "" , `createdAt` (string).
3. Firestore > collection **usernames** > Document ID = `admin`, fields: `uid` (the UID), `email` (the same email).
4. Log in to the app with username `admin` and your password.

Students then sign up inside the app (they need an email). Admins can deactivate, assign a section,
email a password-reset link, delete profiles, and view analytics.

## Notes
- Deleting a user removes their profile and progress. Their login entry can only be removed in the Firebase console.
- Lessons and quizzes still live in `src/data/lessons.js` and `quizzes.js`.

## 3. NativeWind (Tailwind) setup
```
npm install nativewind@^4 
npm install -D tailwindcss@^3.4.17
npx expo start -c
```
- Config files: `babel.config.js`, `metro.config.js`, `tailwind.config.js`, `global.css`, `nativewind-env.d.ts`.
- Colors are defined in `tailwind.config.js` (same palette as `src/theme.js`). Dark mode uses the `dark:` prefix and follows the in-app toggle.
- Already converted: `login.jsx`, `ProfileEditor.jsx`, `packets.jsx`. The other screens still use `themedStyles`; both styles work at the same time.
- If install shows a version/peer-dependency error, copy the error and send it so it can be fixed.

## 4. Login / Register screens (gradient design)
Run once: `npx expo install expo-linear-gradient`
- Login accepts **username or email**. Register asks for first name, M.I., last name, student number, username, email, year level, section, password (8+ chars with uppercase, lowercase, number) and confirm password.
- "Remember me" keeps the student signed in the next time the app opens.
- Brand colors for these screens are `BRAND` and `GRAD` at the top of `src/app/login.jsx`.

## 5. CvSU email + verification
- Students must register with a `@cvsu.edu.ph` email (checked in `src/lib/auth.jsx`, `CVSU_EMAIL`).
- Cloud mode (Firebase): after sign up, Firebase emails a verification link. The app shows a "Verify your email" screen and continues automatically once the link is opened. Students cannot log in until verified. Admins (created in the console) are not blocked.
- Firebase console > Authentication > Templates: you can edit the verification email text there.
- Local mode cannot send emails, so accounts are created without verification.

## 6. Network Lab (Playground tab)
`src/components/PacketLab.jsx` - Packet Tracer-style workspace: device bar (PC / Switch / Router), Select, Cable, Ping, Delete tools, Config + CLI panel per device, animated packet on ping, and an Example button.

## 7. Update 2: database structure, XP and badges
- **Re-publish `firestore.rules`**: Firestore > Rules > paste the whole file > Publish.
- The progress collection is now named `learningProgress` (it was `progress`). New student data goes there automatically.
- New collections appear by themselves when a student uses the app: `achievements` (XP, streak, badges) and `activityLogs`.
- See `DATA_MODEL.md` for every collection and the XP rules.
- Making another developer an admin: create the account in Authentication, then add `users/{uid}` with `role = admin` (same fields as the first admin).

## 8. Update 3: Modules and Packets
- **Re-publish `firestore.rules` again** (new award keys for packets).
- Opening a module no longer completes it. A student finishes a module by finishing all its packets, then its quiz unlocks and the next module opens.
- Test accounts that already had a module marked as read keep it as done.

## 9. Update 4: Exams
- **Re-publish `firestore.rules`** again (attempt limits, exam results and the daily challenge).
- The old "most missed questions" list in the Admin tab will stay empty until the next update, which rebuilds the admin dashboard on the new exam data.
- To test the attempt limit quickly: start the same exam 3 times in a row. The 4th try should show a break message.

## 10. Update 5: Lab
- **Re-publish `firestore.rules`** (lab projects and experiment awards).
- Test checklist: pinch with two fingers on empty space, drag a device while zoomed, undo / redo, save a project, reopen it, and start the "First ping" experiment from the flask button.

## 11. Update 6: Admin dashboard (IMPORTANT, do this first)
The rules now require **two things** for an admin, so existing admins are locked out until step 1 is done.

1. **Create the allowlist.** Firestore > start collection `appSettings` > Document ID = `adminAllowlist` > field `emails` (type **array**) with each admin email as a **lowercase string**, for example `yourname@gmail.com`. Use the exact email the admin signs in with.
2. Make sure each admin also has `users/{uid}` with `role = admin` (see section 2).
3. **Re-publish `firestore.rules`.**
4. Sign in as admin and open the Admin tab. "Access denied" means the role or the allowlist entry is missing or the email does not match.

Adding another developer later: create their account in Authentication, add `users/{uid}` with `role = admin`, then add their email to the `emails` array.
Removing an admin: delete their email from the `emails` array (that alone removes all admin access).
