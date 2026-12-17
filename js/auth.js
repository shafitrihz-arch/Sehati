
/* =====================================================
   SEHATI | AUTH SYSTEM
   Penyimpanan akun, sesi, login, register, update profil
   ===================================================== */

(() => {
    "use strict";

    const USERS_KEY = "sehati-users";
    const SESSION_KEY = "sehati-session";
    const LOGIN_PAGE = "login.html";
    const HOME_PAGE = "homepage.html";

    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

    const normalizeEmail = email =>
        String(email || "").trim().toLowerCase();

    const isValidEmail = email =>
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    const firstName = name =>
        String(name || "").trim().split(/\s+/)[0] || "";

    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function writeJSON(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch {
            return false;
        }
    }

    const STORAGE_ERROR =
        "Penyimpanan browser tidak tersedia. Periksa pengaturan browser.";

    /* =====================================================
       PASSWORD HASH
    ===================================================== */

    const hasSubtle = () =>
        Boolean(window.crypto && window.crypto.subtle);

    const toHex = bytes =>
        Array.from(bytes, b =>
            b.toString(16).padStart(2, "0")
        ).join("");

    function randomSalt() {
        const bytes = new Uint8Array(16);

        if (window.crypto && crypto.getRandomValues) {
            crypto.getRandomValues(bytes);
        } else {
            for (let i = 0; i < bytes.length; i++) {
                bytes[i] = Math.floor(Math.random() * 256);
            }
        }

        return toHex(bytes);
    }

    async function hashPassword(password, salt) {
        const input = `${salt}:${password}`;
        const encoded = new TextEncoder().encode(input);

        if (hasSubtle()) {
            const digest = await crypto.subtle.digest(
                "SHA-256",
                encoded
            );

            return `sha256:${toHex(new Uint8Array(digest))}`;
        }

        return `plain:${btoa(String.fromCharCode(...encoded))}`;
    }

    /* =====================================================
       DATA PENGGUNA
    ===================================================== */

    const getUsers = () => {
        const list = readJSON(USERS_KEY, []);
        return Array.isArray(list) ? list : [];
    };

    function getSession() {
        const session = readJSON(SESSION_KEY, null);

        return session &&
            typeof session === "object" &&
            session.email
            ? session
            : null;
    }

    const isLoggedIn = () => getSession() !== null;

    /* =====================================================
       REGISTER
    ===================================================== */

    async function register({ name, email, password }) {
        const cleanName = String(name || "")
            .trim()
            .replace(/\s+/g, " ");

        const cleanEmail = normalizeEmail(email);
        const users = getUsers();

        if (users.some(u => u.email === cleanEmail)) {
            return {
                ok: false,
                field: "email",
                error: "Email ini sudah terdaftar. Silakan Sign In."
            };
        }

        const salt = randomSalt();
        const hash = await hashPassword(password, salt);

        users.push({
            name: cleanName,
            email: cleanEmail,
            salt,
            hash,
            createdAt: new Date().toISOString()
        });

        if (!writeJSON(USERS_KEY, users)) {
            return {
                ok: false,
                error: STORAGE_ERROR
            };
        }

        return { ok: true };
    }

    /* =====================================================
       LOGIN
    ===================================================== */

    async function login(email, password) {
        const cleanEmail = normalizeEmail(email);

        const user = getUsers().find(
            u => u.email === cleanEmail
        );

        if (!user) {
            return {
                ok: false,
                field: "email",
                error: "Email belum terdaftar. Silakan Sign Up."
            };
        }

        if (
            user.hash.startsWith("sha256:") &&
            !hasSubtle()
        ) {
            return {
                ok: false,
                error: "Buka aplikasi melalui localhost atau HTTPS."
            };
        }

        const hash = await hashPassword(password, user.salt);

        if (hash !== user.hash) {
            return {
                ok: false,
                field: "password",
                error: "Kata sandi salah. Coba lagi."
            };
        }

        const session = {
            email: user.email,
            name: user.name,
            at: Date.now()
        };

        if (!writeJSON(SESSION_KEY, session)) {
            return {
                ok: false,
                error: STORAGE_ERROR
            };
        }

        return {
            ok: true,
            user: session
        };
    }

    /* =====================================================
       UPDATE PROFILE
       Sinkronisasi nama dan email ke akun serta sesi
    ===================================================== */

    function updateProfile({ name, email }) {
        const session = getSession();

        if (!session) {
            return {
                ok: false,
                error: "Sesi login tidak ditemukan. Silakan login kembali."
            };
        }

        const cleanName = String(name || "")
            .trim()
            .replace(/\s+/g, " ");

        const cleanEmail = normalizeEmail(email);

        if (cleanName.length < 2) {
            return {
                ok: false,
                field: "name",
                error: "Nama minimal 2 karakter."
            };
        }

        if (!isValidEmail(cleanEmail)) {
            return {
                ok: false,
                field: "email",
                error: "Format email tidak valid."
            };
        }

        const users = getUsers();

        const duplicate = users.some(
            u => u.email === cleanEmail &&
                u.email !== session.email
        );

        if (duplicate) {
            return {
                ok: false,
                field: "email",
                error: "Email sudah digunakan akun lain."
            };
        }

        const user = users.find(
            u => u.email === session.email
        );

        if (!user) {
            return {
                ok: false,
                error: "Data akun tidak ditemukan."
            };
        }

        const updatedUsers = users.map(u =>
            u.email === session.email
                ? { ...u, name: cleanName, email: cleanEmail }
                : u
        );

        if (!writeJSON(USERS_KEY, updatedUsers)) {
            return {
                ok: false,
                error: STORAGE_ERROR
            };
        }

        const updatedSession = {
            ...session,
            name: cleanName,
            email: cleanEmail
        };

        if (!writeJSON(SESSION_KEY, updatedSession)) {
            return {
                ok: false,
                error: STORAGE_ERROR
            };
        }

        return {
            ok: true,
            user: updatedSession
        };
    }

    /* =====================================================
       LOGOUT
    ===================================================== */

    function logout(redirectTo = LOGIN_PAGE) {
        try {
            localStorage.removeItem(SESSION_KEY);
        } catch {}

        if (redirectTo) {
            window.location.href = redirectTo;
        }
    }

    /* =====================================================
       PAGE GUARD
    ===================================================== */

    function requireLogin(loginPage = LOGIN_PAGE) {
        if (isLoggedIn()) return true;

        const file =
            window.location.pathname.split("/").pop() ||
            HOME_PAGE;

        window.location.replace(
            `${loginPage}?next=${encodeURIComponent(file)}`
        );

        return false;
    }

    function redirectIfLoggedIn(target = HOME_PAGE) {
        if (isLoggedIn()) {
            window.location.replace(target);
            return true;
        }

        return false;
    }

    function safeNext() {
        const next = new URLSearchParams(
            window.location.search
        ).get("next");

        if (!next || !/^[\w-]+\.html$/.test(next)) {
            return null;
        }

        if (next === LOGIN_PAGE || next === "signup.html") {
            return null;
        }

        return next;
    }

    /* =====================================================
       UI HELPERS
    ===================================================== */

    function createMessage(anchor) {
        const el = document.createElement("p");

        el.className = "auth-message";
        el.hidden = true;

        anchor.parentNode.insertBefore(el, anchor);

        return {
            show(text, type = "error") {
                el.hidden = false;
                el.className = `auth-message is-${type}`;
                el.setAttribute(
                    "role",
                    type === "error" ? "alert" : "status"
                );
                el.textContent = text;
            },

            clear() {
                el.hidden = true;
                el.textContent = "";
            }
        };
    }

    function markInvalid(input) {
        if (!input) return;

        input.classList.add("is-invalid");
        input.setAttribute("aria-invalid", "true");
    }

    function clearInvalid(...inputs) {
        inputs.forEach(input => {
            if (!input) return;

            input.classList.remove("is-invalid");
            input.removeAttribute("aria-invalid");
        });
    }

    function shake(el) {
        if (!el) return;

        el.classList.remove("is-shake");
        void el.offsetWidth;
        el.classList.add("is-shake");
    }

    function setLoading(button, loading, loadingText = "Memproses…") {
        if (!button) return;

        if (loading) {
            button.dataset.label = button.textContent.trim();
            button.textContent = loadingText;
            button.disabled = true;
            button.setAttribute("aria-busy", "true");
        } else {
            button.textContent =
                button.dataset.label || button.textContent;

            button.disabled = false;
            button.removeAttribute("aria-busy");
        }
    }

    const EYE =
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';

    const EYE_OFF =
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.9 10.9 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.1 9.1 0 0 1 12 5c6.5 0 10 7 10 7a18.6 18.6 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="m2 2 20 20"/></svg>';

    function enablePasswordToggle(input) {
        if (!input || input.closest(".password-wrap")) return;

        const wrap = document.createElement("div");
        wrap.className = "password-wrap";

        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);

        input.classList.add("has-toggle");

        const button = document.createElement("button");
        button.type = "button";
        button.className = "password-toggle";
        button.setAttribute("aria-label", "Tampilkan kata sandi");
        button.setAttribute("aria-pressed", "false");
        button.innerHTML = EYE;

        wrap.appendChild(button);

        const place = () => {
            button.style.top =
                `${input.offsetTop + input.offsetHeight / 2}px`;
        };

        place();
        window.addEventListener("resize", place);
        window.addEventListener("load", place);

        button.addEventListener("click", () => {
            const reveal = input.type === "password";

            input.type = reveal ? "text" : "password";
            button.innerHTML = reveal ? EYE_OFF : EYE;

            button.setAttribute("aria-pressed", String(reveal));
            button.setAttribute(
                "aria-label",
                reveal
                    ? "Sembunyikan kata sandi"
                    : "Tampilkan kata sandi"
            );

            input.focus();
        });
    }

    /* =====================================================
       AUTO USER DATA
    ===================================================== */

    function applyUserToPage() {
        const session = getSession();

        if (session) {
            document.querySelectorAll("[data-user-name]")
                .forEach(el => {
                    el.textContent =
                        firstName(session.name) || el.textContent;
                });

            document.querySelectorAll("[data-user-fullname]")
                .forEach(el => {
                    el.textContent = session.name || el.textContent;
                });

            document.querySelectorAll("[data-user-email]")
                .forEach(el => {
                    el.textContent = session.email;
                });
        }

        document.querySelectorAll("[data-logout]")
            .forEach(el => {
                el.addEventListener("click", event => {
                    event.preventDefault();
                    logout();
                });
            });
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            applyUserToPage
        );
    } else {
        applyUserToPage();
    }

    /* =====================================================
       PUBLIC API
    ===================================================== */

    window.SehatiAuth = {
        HOME_PAGE,
        LOGIN_PAGE,
        wait,
        normalizeEmail,
        isValidEmail,
        firstName,
        getSession,
        isLoggedIn,
        register,
        login,
        updateProfile,
        logout,
        requireLogin,
        redirectIfLoggedIn,
        safeNext,
        createMessage,
        markInvalid,
        clearInvalid,
        shake,
        setLoading,
        enablePasswordToggle
    };

})();
