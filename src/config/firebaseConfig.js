// ---------------------------------------------------------------
// FIREBASE SETUP (optional)
//
// Leave this as `null` and the app runs in LOCAL MODE
// (data stays on one phone, same as before).
//
// To turn on CLOUD MODE (shared users, progress and admin analytics):
//   1. Create a project at https://console.firebase.google.com
//   2. Add a Web app, then copy its config object here
//   3. Enable Authentication > Email/Password
//   4. Create a Firestore database and paste firestore.rules
//   5. Run:  npx expo install firebase
// Full steps are in SETUP.md.
// ---------------------------------------------------------------
export const firebaseConfig = null;

// Example:
// export const firebaseConfig = {
//   apiKey: 'AIza...',
//   authDomain: 'your-app.firebaseapp.com',
//   projectId: 'your-app',
//   storageBucket: 'your-app.appspot.com',
//   messagingSenderId: '123456789',
//   appId: '1:123456789:web:abcdef',
// };
