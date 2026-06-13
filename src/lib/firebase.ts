import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

// Public Firebase Web SDK config. These values are safe in the client bundle.
const firebaseConfig = {
  apiKey: "AIzaSyAAHf1YQ7sHAcwlMN8-QiNsT0LF8zS1AVM",
  authDomain: "naslookapp-ecf15.firebaseapp.com",
  databaseURL: "https://naslookapp-ecf15-default-rtdb.firebaseio.com",
  projectId: "naslookapp-ecf15",
  storageBucket: "naslookapp-ecf15.firebasestorage.app",
  messagingSenderId: "574849261990",
  appId: "1:574849261990:web:b594c1fbf112a48cc4af67",
  measurementId: "G-H7ZQGQWVZQ",
};

let _app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;
let _storage: FirebaseStorage | null = null;

function ensureApp(): FirebaseApp {
  if (_app) return _app;
  _app = getApps()[0] ?? initializeApp(firebaseConfig);
  return _app;
}

export function getFirebaseApp() {
  return ensureApp();
}

export function getFirebaseAuth(): Auth {
  if (!_auth) _auth = getAuth(ensureApp());
  return _auth;
}

export function getFirebaseDb(): Firestore {
  if (!_db) _db = getFirestore(ensureApp(), "almangaf");
  return _db;
}

export function getFirebaseStorage(): FirebaseStorage {
  if (!_storage) _storage = getStorage(ensureApp());
  return _storage;
}
