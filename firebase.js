
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "COLE_A_API_KEY_DO_FIREBASE",
  authDomain: "heavy-land.firebaseapp.com",
  projectId: "heavy-land",
  storageBucket: "heavy-land.firebasestorage.app",
  messagingSenderId: "939252492702",
  appId: "COLE_O_APP_ID_DO_FIREBASE"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
