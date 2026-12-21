// Shared Firebase initialization and common utilities for NutriTrac
(function () {
  const firebaseConfig = {
    apiKey: "AIzaSyAYDpE74ejeGztWmdFmDNw6BPqLSPaXDF8",
    authDomain: "nutritrack-9ppe3.firebaseapp.com",
    projectId: "nutritrack-9ppe3",
    storageBucket: "nutritrack-9ppe3.firebasestorage.app",
    messagingSenderId: "618648295754",
    appId: "1:618648295754:web:6814a5b098139c286689b3"
  };

  if (typeof firebase !== "undefined" && !firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  window.ntAuth =
    typeof firebase !== "undefined" && typeof firebase.auth === "function"
      ? firebase.auth()
      : null;
  window.ntDb =
    typeof firebase !== "undefined" && typeof firebase.firestore === "function"
      ? firebase.firestore()
      : null;
  window.ntEnsureDb = function () {
    if (!window.ntDb && typeof firebase !== "undefined" && typeof firebase.firestore === "function") {
      window.ntDb = firebase.firestore();
    }
    return window.ntDb;
  };

  window.ntLocalToday = function () {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  };

  window.ntEscapeHtml = function (str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  window.ntGetTheme = function () {
    return (
      localStorage.getItem("nutritrac_theme") ||
      localStorage.getItem("nourish_theme") ||
      "light"
    );
  };

  window.ntSaveTheme = function (theme) {
    localStorage.setItem("nutritrac_theme", theme);
    localStorage.setItem("nourish_theme", theme);
  };
})();
