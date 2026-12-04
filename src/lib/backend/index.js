import { firebaseConfig } from '../../config/firebaseConfig';

// One interface, two implementations:
//   local.js    - AsyncStorage on this device (no setup)
//   firebase.js - Firebase Auth + Firestore (shared across phones)
// The firebase file is only loaded when a config is provided, so
// the app still starts even if the `firebase` package is not installed.
const backend = firebaseConfig
  ? require('./firebase').default
  : require('./local').default;

export const isCloud = !!firebaseConfig;
export default backend;
