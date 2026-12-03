import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Ganti dengan konfigurasi Firebase proyek utama kamu
export const firebaseConfig = {
 const firebaseConfig = {
  apiKey: "AIzaSyCK0_CU83r1h9N_QV98up22i8e0nIQ7p_w",
  authDomain: "kurikulum-generator.firebaseapp.com",
  projectId: "kurikulum-generator",
  storageBucket: "kurikulum-generator.firebasestorage.app",
  messagingSenderId: "429315802355",
  appId: "1:429315802355:web:d2d6680d6dda7c28c62386"
};


const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

const PROFILE_STORAGE_KEY = "kurgenUserProfile";

const HOME_BY_ROLE = {
  wakasek: "./kurgen.html",
  admin: "./kurgen.html",
  guru: "./adm-guru.html"
};

function normalizeRole(role) {
  return String(role || "").toLowerCase().trim();
}

function clearCachedProfile() {
  try {
    sessionStorage.removeItem(PROFILE_STORAGE_KEY);
  } catch (_) {}
}

/**
 * Melindungi halaman sesuai role yang diizinkan.
 * Mengembalikan { user, profile, auth, db } jika valid.
 */
export function requireRole(allowedRoles = ["wakasek", "admin"], options = {}) {
  const loginPath = options.loginPath || "./login.html";
  const allowedSet = new Set(allowedRoles.map(normalizeRole));

  return new Promise((resolve) => {
    let settled = false;

    onAuthStateChanged(auth, async (user) => {
      if (settled) return;

      if (!user) {
        clearCachedProfile();
        settled = true;
        window.location.replace(loginPath);
        return;
      }

      try {
        const userSnap = await getDoc(doc(db, "pengguna", user.uid));
        if (!userSnap.exists()) {
          clearCachedProfile();
          await signOut(auth);
          settled = true;
          window.location.replace(`${loginPath}?reason=no_profile`);
          return;
        }

        const raw = userSnap.data();
        const role = normalizeRole(raw.role);

        if (raw.aktif === false) {
          clearCachedProfile();
          await signOut(auth);
          settled = true;
          window.location.replace(`${loginPath}?reason=inactive`);
          return;
        }

        if (!allowedSet.has(role)) {
          const fallbackUrl = HOME_BY_ROLE[role] || loginPath;
          settled = true;
          window.location.replace(fallbackUrl);
          return;
        }

        const profile = {
          uid: user.uid,
          email: user.email || raw.email || "",
          nama: raw.nama || user.email || "Pengguna",
          role,
          mapel: raw.mapel || "",
          kelasAmpuan: Array.isArray(raw.kelasAmpuan) ? raw.kelasAmpuan : []
        };

        try {
          sessionStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
        } catch (_) {}

        settled = true;
        resolve({ user, profile, auth, db });
      } catch (err) {
        console.error("Gagal memverifikasi role pengguna:", err);
        settled = true;
        window.location.replace(`${loginPath}?reason=auth_error`);
      }
    });
  });
}

/**
 * Mengakhiri sesi Firebase Auth dan membersihkan cache profil lokal.
 */
export async function logoutUser(redirectTo = "./login.html") {
  clearCachedProfile();
  try {
    await signOut(auth);
  } finally {
    window.location.replace(redirectTo);
  }
}

/**
 * Helper opsional untuk menampilkan nama/role dan mengikat tombol logout.
 */
export function bindUserHeader(profile, { nameSelector, roleSelector, logoutSelector } = {}) {
  if (nameSelector) {
    const el = document.querySelector(nameSelector);
    if (el) el.textContent = profile.nama;
  }
  if (roleSelector) {
    const el = document.querySelector(roleSelector);
    if (el) el.textContent = profile.role.toUpperCase();
  }
  if (logoutSelector) {
    const btn = document.querySelector(logoutSelector);
    if (btn) {
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        btn.disabled = true;
        await logoutUser("./login.html");
      });
    }
  }
}
