
/* =========================================
   SEHATI - GLOBAL JAVASCRIPT
   Fungsi umum untuk seluruh halaman
========================================= */

document.addEventListener("DOMContentLoaded", () => {

    // 1. Tahun otomatis pada footer
    document.querySelectorAll("[data-year]").forEach(element => {
        element.textContent = new Date().getFullYear();
    });

    // 2. Tanggal otomatis pada homepage
    const dateElement = document.querySelector(".date-pill span");

    if (dateElement) {
        const today = new Date();

        dateElement.textContent = new Intl.DateTimeFormat("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(today);
    }

    // 3. Tombol kembali ke atas
    document.querySelectorAll("[data-back-to-top]").forEach(button => {
        button.addEventListener("click", () => {
            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        });
    });

    // 4. Tutup dropdown ketika klik di luar
    document.addEventListener("click", event => {
        document.querySelectorAll("[data-global-dropdown].is-open")
            .forEach(dropdown => {
                if (!dropdown.contains(event.target)) {
                    dropdown.classList.remove("is-open");
                }
            });
    });

    // 5. Toggle password
    document.querySelectorAll("[data-toggle-password]").forEach(button => {
        button.addEventListener("click", () => {
            const input = document.querySelector(
                button.dataset.togglePassword
            );

            if (!input) return;

            input.type = input.type === "password"
                ? "text"
                : "password";
        });
    });

    // 6. Navigasi aktif otomatis
    const currentPage = window.location.pathname.split("/").pop();

    document.querySelectorAll(".sidebar-link").forEach(link => {
        const linkPage = link.getAttribute("href");

        if (linkPage === currentPage) {
            document.querySelectorAll(".sidebar-link")
                .forEach(item => item.classList.remove("active"));

            link.classList.add("active");
        }
    });

    // 7. Checklist interaktif
    document.querySelectorAll(".checklist-item").forEach(item => {

        item.style.cursor = "pointer";
        item.setAttribute("role", "button");
        item.setAttribute("tabindex", "0");

    });

    // 8. Konfirmasi logout
    document.querySelectorAll("[data-logout]").forEach(button => {
        button.addEventListener("click", event => {
            const confirmed = confirm(
                "Apakah kamu yakin ingin keluar dari SEHATI?"
            );

            if (!confirmed) {
                event.preventDefault();
            }
        });
    });

    // 9. Konfirmasi aksi umum
    document.querySelectorAll("[data-confirm]").forEach(button => {
        button.addEventListener("click", event => {
            const message = button.dataset.confirm;

            if (!confirm(message)) {
                event.preventDefault();
            }
        });
    });

});


    // =====================================
    // SINKRONISASI NAMA DAN FOTO PROFIL
    // =====================================

    function syncUserIdentity() {

        const userName =
            localStorage.getItem("sehatiUserName") || "Shaz";

        const userPhoto =
            localStorage.getItem("sehatiProfilePhoto") || "assets/profile.png";

        // Sinkronisasi foto profil
        document.querySelectorAll(
            ".profile-avatar, #profilePhoto, [data-user-photo]"
        ).forEach(image => {
            image.src = userPhoto;
        });

        // Sinkronisasi nama pengguna
        document.querySelectorAll(
            "#profileDisplayName, #accountName, [data-user-name]"
        ).forEach(element => {
            element.textContent = userName;
        });

        // Sinkronisasi sapaan Homepage
        const welcomeTitle = document.querySelector(".welcome-text h1");

        if (welcomeTitle) {
            welcomeTitle.textContent = `Hai, ${userName}!`;
        }
    }

    // Jalankan saat halaman dibuka
    syncUserIdentity();

    // Sinkronisasi jika data berubah dari tab browser lain
    window.addEventListener("storage", event => {
        if (
            event.key === "sehatiUserName" ||
            event.key === "sehatiProfilePhoto"
        ) {
            syncUserIdentity();
        }
    });


document.addEventListener("DOMContentLoaded", () => {

    /* =====================================
       1. TANGGAL OTOMATIS
    ===================================== */

    const dateElement = document.querySelector("#globalDate");

    if (dateElement) {
        const today = new Date();

        const formattedDate = new Intl.DateTimeFormat("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(today);

        dateElement.textContent =
            formattedDate.charAt(0).toUpperCase() +
            formattedDate.slice(1);
    }


    /* =====================================
       2. TOMBOL NOTIFIKASI
    ===================================== */

    const notificationButton = document.querySelector(
        "#notificationButton"
    );

    if (notificationButton) {
        notificationButton.addEventListener("click", () => {
            alert("Belum ada notifikasi baru. Tetap semangat menjalani kebiasaan sehatmu! 💗");
        });
    }


    /* =====================================
       3. TOMBOL PENCARIAN
    ===================================== */

    const searchButton = document.querySelector("#searchButton");

    if (searchButton) {
        searchButton.addEventListener("click", () => {

            // Cari kolom pencarian yang tersedia di halaman
            const searchInput = document.querySelector(
                "#mh-cari, [data-create-search], input[type='search']"
            );

            if (searchInput) {
                searchInput.focus();
                searchInput.scrollIntoView({
                    behavior: "smooth",
                    block: "center"
                });
            } else {
                alert("Kolom pencarian belum tersedia di halaman ini.");
            }

        });
    }


    /* =====================================
       4. CHECKLIST GLOBAL
       Tidak mengatur checklist Homepage.
    ===================================== */

    // Checklist Homepage sepenuhnya dikelola
    // oleh homepage.js agar tidak terjadi bentrok.

});
