/* =====================================================
   SEHATI | LOGIN JS
   Halaman: login.html
   Membutuhkan: auth.js (dimuat lebih dulu)
   ===================================================== */

(() => {
    "use strict";

    const Auth = window.SehatiAuth;
    if (!Auth) {
        console.error("login.js: auth.js belum dimuat. Pasang auth.js sebelum login.js.");

        const brokenForm = document.getElementById("loginForm");
        if (brokenForm) {
            brokenForm.addEventListener("submit", (e) => {
                e.preventDefault();
                alert("File js/auth.js belum termuat. Periksa tag <script> dan lokasi file (js/auth.js), lalu buka Console (F12) untuk detailnya.");
            });
        }
        return;
    }

    // Halaman login selalu tampil, walau masih ada sesi sebelumnya.
    // Sesi lama otomatis diganti saat user berhasil login lagi.

    const form = document.getElementById("loginForm");
    const emailInput = document.getElementById("loginEmail");
    const passwordInput = document.getElementById("loginPassword");
    const submitButton = form.querySelector('button[type="submit"]');

    const message = Auth.createMessage(submitButton);

    // tombol lihat / sembunyikan kata sandi
    Auth.enablePasswordToggle(passwordInput);

    // atribut bantu untuk password manager & aksesibilitas
    form.noValidate = true;
    emailInput.autocomplete = "email";
    passwordInput.autocomplete = "current-password";
    emailInput.setAttribute("aria-label", "Email");
    passwordInput.setAttribute("aria-label", "Kata sandi");


    /* -------------------------------------------------
       PESAN DARI HALAMAN SIGN UP
       ------------------------------------------------- */
    const params = new URLSearchParams(window.location.search);

    if (params.get("registered") === "1") {
        message.show("Akun berhasil dibuat. Silakan masuk.", "success");

        const registeredEmail = params.get("email");
        if (registeredEmail) {
            emailInput.value = registeredEmail;
            passwordInput.focus();
        }
    } else if (params.get("next")) {
        message.show("Silakan masuk terlebih dahulu untuk melanjutkan.", "info");
    }


    /* -------------------------------------------------
       HAPUS STATUS ERROR SAAT MENGETIK
       ------------------------------------------------- */
    [emailInput, passwordInput].forEach((input) => {
        input.addEventListener("input", () => {
            Auth.clearInvalid(input);
            message.clear();
        });
    });


    /* -------------------------------------------------
       SUBMIT
       ------------------------------------------------- */
    function fail(text, input) {
        Auth.setLoading(submitButton, false);
        message.show(text, "error");
        Auth.markInvalid(input);
        Auth.shake(form);
        if (input) input.focus();
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        Auth.clearInvalid(emailInput, passwordInput);
        message.clear();

        const email = Auth.normalizeEmail(emailInput.value);
        const password = passwordInput.value;

        if (!email) return fail("Email belum diisi.", emailInput);
        if (!Auth.isValidEmail(email)) return fail("Format email tidak valid.", emailInput);
        if (!password) return fail("Kata sandi belum diisi.", passwordInput);

        Auth.setLoading(submitButton, true, "Memproses…");

        // jeda singkat agar status loading terlihat halus
        let result;
        try {
            [result] = await Promise.all([Auth.login(email, password), Auth.wait(450)]);
        } catch (err) {
            console.error("Login gagal:", err);
            return fail(`Terjadi kesalahan saat masuk: ${err && err.message ? err.message : err}`, null);
        }

        if (!result.ok) {
            const target =
                result.field === "email" ? emailInput :
                result.field === "password" ? passwordInput : null;
            return fail(result.error, target);
        }

        message.show(`Selamat datang, ${Auth.firstName(result.user.name)}!`, "success");
        submitButton.textContent = "Berhasil";

        await Auth.wait(700);
        window.location.href = Auth.safeNext() || Auth.HOME_PAGE;
    });
})();
