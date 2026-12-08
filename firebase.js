
const firebaseConfig = {
  apiKey: "AIzaSyAopcP5QqKFSfxct3TcghVEB6u--RS5olI",
  authDomain: "riyad-alwahy-2afc8.firebaseapp.com",
  projectId: "riyad-alwahy-2afc8",
  storageBucket: "riyad-alwahy-2afc8.firebasestorage.app",
  messagingSenderId: "112988491515",
  appId: "1:112988491515:web:dbecdd38ef4510ffdd2a5e"
};

firebase.initializeApp(firebaseConfig);

const db = firebase.firestore();
const auth = firebase.auth();
