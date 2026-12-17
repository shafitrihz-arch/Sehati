/* =====================================================
   SEHATI | SIGN UP JS
   Halaman: signup.html
   Membutuhkan: auth.js (dimuat lebih dulu)
   ===================================================== */

(() => {
    "use strict";

    const Auth = window.SehatiAuth;
    if (!Auth) {
        console.error("signup.js: auth.js belum dimuat. Pasang auth.js sebelum signup.js.");

        // tanpa ini, form akan reload halaman tanpa pesan apa pun
        const brokenForm = document.getElementById("signupForm");
        if (brokenForm) {
            brokenForm.addEventListener("submit", (e) => {
                e.preventDefault();
                alert("File js/auth.js belum termuat. Periksa tag <script> dan lokasi file (js/auth.js), lalu buka Console (F12) untuk detailnya.");
            });
        }
        return;
    }

    // Halaman Sign Up selalu tampil, walau masih ada sesi sebelumnya.

    const MIN_PASSWORD = 6;

    const form = document.getElementById("signupForm");
    const nameInput = document.getElementById("signupName");
    const emailInput = document.getElementById("signupEmail");
    const passwordInput = document.getElementById("signupPassword");
    const confirmInput = document.getElementById("confirmPassword");
    const submitButton = form.querySelector(".signup-button");
    const socialWrap = form.querySelector(".signup-social");

    // pesan ditempatkan tepat di atas tombol media sosial
    const message = Auth.createMessage(socialWrap || submitButton);

    // tombol lihat / sembunyikan kata sandi
    Auth.enablePasswordToggle(passwordInput);
    Auth.enablePasswordToggle(confirmInput);

    // atribut bantu untuk password manager
    nameInput.autocomplete = "name";
    emailInput.autocomplete = "email";
    passwordInput.autocomplete = "new-password";
    confirmInput.autocomplete = "new-password";
    passwordInput.minLength = MIN_PASSWORD;

    // validasi dilakukan oleh script ini, supaya pesan selalu tampil di dalam form
    form.noValidate = true;


    /* -------------------------------------------------
       VALIDASI LANGSUNG
       ------------------------------------------------- */
    const allInputs = [nameInput, emailInput, passwordInput, confirmInput];

    allInputs.forEach((input) => {
        input.addEventListener("input", () => {
            Auth.clearInvalid(input);
            message.clear();
        });
    });

    // cek kecocokan kata sandi saat mengetik di kolom konfirmasi
    function checkConfirmMatch() {
        if (!confirmInput.value) {
            Auth.clearInvalid(confirmInput);
            return;
        }
        if (confirmInput.value !== passwordInput.value) {
            Auth.markInvalid(confirmInput);
        } else {
            Auth.clearInvalid(confirmInput);
        }
    }

    confirmInput.addEventListener("input", checkConfirmMatch);
    passwordInput.addEventListener("input", () => {
        if (confirmInput.value) checkConfirmMatch();
    });


    /* -------------------------------------------------
       TOMBOL MEDIA SOSIAL (belum tersedia)
       ------------------------------------------------- */
    form.querySelector(".social-facebook")?.addEventListener("click", () => {
        message.show("Daftar dengan Facebook belum tersedia. Silakan daftar menggunakan email.", "info");
    });

    form.querySelector(".social-google")?.addEventListener("click", () => {
        message.show("Daftar dengan Google belum tersedia. Silakan daftar menggunakan email.", "info");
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

    function validate() {
        const name = nameInput.value.trim().replace(/\s+/g, " ");
        const email = Auth.normalizeEmail(emailInput.value);
        const password = passwordInput.value;
        const confirm = confirmInput.value;

        if (!name) return { error: "Nama lengkap belum diisi.", input: nameInput };
        if (name.length < 2) return { error: "Nama minimal 2 karakter.", input: nameInput };
        if (name.length > 60) return { error: "Nama maksimal 60 karakter.", input: nameInput };

        if (!email) return { error: "Email belum diisi.", input: emailInput };
        if (!Auth.isValidEmail(email)) return { error: "Format email tidak valid.", input: emailInput };

        if (!password) return { error: "Kata sandi belum dibuat.", input: passwordInput };
        if (password.length < MIN_PASSWORD) {
            return { error: `Kata sandi minimal ${MIN_PASSWORD} karakter.`, input: passwordInput };
        }

        if (!confirm) return { error: "Ulangi kata sandi pada kolom konfirmasi.", input: confirmInput };
        if (confirm !== password) {
            return { error: "Konfirmasi kata sandi tidak sama.", input: confirmInput };
        }

        return { data: { name, email, password } };
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        Auth.clearInvalid(...allInputs);
        message.clear();

        const { data, error, input } = validate();
        if (error) return fail(error, input);

        Auth.setLoading(submitButton, true, "Membuat akun…");

        let result;
        try {
            [result] = await Promise.all([Auth.register(data), Auth.wait(500)]);
        } catch (err) {
            console.error("Sign up gagal:", err);
            return fail(`Terjadi kesalahan saat membuat akun: ${err && err.message ? err.message : err}`, null);
        }

        if (!result.ok) {
            return fail(result.error, result.field === "email" ? emailInput : null);
        }

        message.show("Akun berhasil dibuat! Mengalihkan ke halaman Sign In…", "success");
        submitButton.textContent = "Berhasil";

        await Auth.wait(900);

        const next = new URLSearchParams(window.location.search).get("next");
        const query = new URLSearchParams({ registered: "1", email: data.email });
        if (next) query.set("next", next);

        window.location.href = `login.html?${query.toString()}`;
    });
})();
