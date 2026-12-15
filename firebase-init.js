// Shared Firebase initialization and common utilities for NutriTrac
(function () {
  const firebaseConfig = {
    apiKey: "AIzaSyD2yIZB_2AO4CbK3Y2ImK1mFgPeldi9H2g",
    authDomain: "nutritrack-36d4c.firebaseapp.com",
    projectId: "nutritrack-36d4c",
    storageBucket: "nutritrack-36d4c.firebasestorage.app",
    messagingSenderId: "291557395881",
    appId: "1:291557395881:android:ed183c201778a2f04248b8"
  };

  if (typeof firebase !== "undefined" && !firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  window.ntAuth = typeof firebase !== "undefined" ? firebase.auth() : null;
  window.ntDb = typeof firebase !== "undefined" ? firebase.firestore() : null;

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
