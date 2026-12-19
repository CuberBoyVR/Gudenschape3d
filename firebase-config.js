/* Wesley & Graber 3D – Firebase config */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAltHg7YswH6YLCPBArmX_WBFqsoyATNg4",
  authDomain: "nexaprint-72495.firebaseapp.com",
  projectId: "nexaprint-72495",
  storageBucket: "nexaprint-72495.firebasestorage.app",
  messagingSenderId: "237283939739",
  appId: "1:237283939739:web:ac755827711eb3d8023d3e",
  measurementId: "G-3QX57F1E1T"
};

/* Firestore Rules (Console → Firestore → Rules → Publish):

rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /usernames/{name} {
      allow read: if true;
      allow create: if request.auth != null;
    }
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /orders/{orderId} {
      allow read: if true;
      allow create: if request.auth != null;
      allow update: if true;
    }
  }
}
*/
