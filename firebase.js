import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const app=initializeApp({apiKey:'AIzaSyDKvCyua6aBB_pb6TyLuu4p9D7XJ-UIFxsY',authDomain:'heavy-land.firebaseapp.com',projectId:'heavy-land',storageBucket:'heavy-land.firebasestorage.app',messagingSenderId:'939252492702',appId:'1:939252492702:web:b91b1ee7cacefcfa784e8f'});
export const auth=getAuth(app), db=getFirestore(app);
