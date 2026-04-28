import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBJ2zOzuvCf9c26FNAYhreYdTVoGj207eU",
  authDomain: "sistema-cobros-416ba.firebaseapp.com",
  projectId: "sistema-cobros-416ba",
  storageBucket: "sistema-cobros-416ba.firebasestorage.app",
  messagingSenderId: "35250833148",
  appId: "1:35250833148:web:884d65a1eec3df4bd17979"
};


// Inicializar Firebase
const app = initializeApp(firebaseConfig);

// Servicios de Firebase
export const auth = getAuth(app);
export const db = getFirestore(app);