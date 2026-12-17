/* =====================================================
   SEHATI | LANDING PAGE JS
   Halaman: landing.html

   Fitur:
   1. Pupil mata maskot mengikuti kursor (halus, dengan easing)
      dan selalu tetap berada di dalam bola mata putih
   2. Saat kursor diam / keluar jendela, pupil melirik pelan sendiri
   3. Maskot berkedip secara acak
   4. Lingkaran dekorasi bergeser lembut mengikuti kursor (parallax)
   5. Menghormati pengaturan "kurangi animasi" pada perangkat
   ===================================================== */

(() => {
    "use strict";

    const page = document.querySelector(".landing-page");
    const mascot = document.getElementById("landingMascot");
    if (!page || !mascot) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const eyes = mascot.querySelector(".mascot-eyes");
    const pupils = Array.from(mascot.querySelectorAll(".pupil")).map((el) => ({
        el,
        side: el.classList.contains("pupil-right") ? "right" : "left",
        x: 0,
        y: 0,
    }));


    /* =====================================================
       PENGATURAN
       ===================================================== */
    const CONFIG = {
        followSpeed: 9,      // makin besar = pupil makin cepat menyusul kursor
        parallaxSpeed: 3,    // kecepatan gerak lingkaran dekorasi
        idleAfter: 3500,     // ms tanpa gerakan kursor sebelum pupil melirik sendiri
        blinkMin: 2600,      // jeda kedip tercepat (ms)
        blinkMax: 6200,      // jeda kedip terlama (ms)
    };

    /*
       GEOMETRI BOLA MATA PUTIH
       Semua angka adalah pecahan dari LEBAR grup mata (.mascot-eyes),
       sehingga ikut menyesuaikan di semua ukuran layar.

       x, y    = titik tengah bola mata putih (dari pojok kiri atas grup mata)
       radius  = jari-jari bola mata putih
       margin  = jarak aman pupil dari tepi bola mata putih

       Jika pupil masih menyentuh / keluar dari tepi putih, perbesar margin
       atau kecilkan radius. Jika geraknya terasa terlalu sempit, lakukan
       sebaliknya.
    */
    const EYE_GEOMETRY = {
        left: { x: 0.2825, y: 0.3474 },
        right: { x: 0.7278, y: 0.3575 },
        radius: 0.1908,
        margin: 0.012,
    };


    /* =====================================================
       1. POSISI KURSOR
       ===================================================== */
    const pointer = {
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
        active: false,
        lastMove: 0,
    };

    const parallax = { x: 0, y: 0, targetX: 0, targetY: 0 };

    function onPointerMove(event) {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.active = true;
        pointer.lastMove = performance.now();

        if (!reduceMotion.matches) {
            parallax.targetX = (event.clientX / window.innerWidth - 0.5) * 2;
            parallax.targetY = (event.clientY / window.innerHeight - 0.5) * 2;
        }
    }

    function onPointerLeave() {
        pointer.active = false;
        parallax.targetX = 0;
        parallax.targetY = 0;
    }

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onPointerLeave);
    window.addEventListener("blur", onPointerLeave);


    /* =====================================================
       2. ANIMASI PUPIL & PARALLAX (satu loop rAF)
       ===================================================== */
    let lastFrame = performance.now();

    function frame(now) {
        const dt = Math.max(0, Math.min(0.05, (now - lastFrame) / 1000));
        lastFrame = now;

        const follow = 1 - Math.exp(-dt * CONFIG.followSpeed);
        const idle = !pointer.active || now - pointer.lastMove > CONFIG.idleAfter;
        const t = now / 1000;
        const eyesWidth = eyes ? eyes.offsetWidth : 0;

        pupils.forEach((pupil, i) => {
            const el = pupil.el;
            const size = el.offsetWidth; // ukuran layout, tidak terpengaruh transform
            if (!size || !eyesWidth) return;

            const rect = el.getBoundingClientRect();
            const pupilRadius = size / 2;
            const white = EYE_GEOMETRY[pupil.side];

            // selisih antara tengah kotak pupil dan tengah bola mata putih (px)
            const shiftX = white.x * eyesWidth - (el.offsetLeft + pupilRadius);
            const shiftY = white.y * eyesWidth - (el.offsetTop + el.offsetHeight / 2);

            // jarak geser maksimum agar pupil tetap di dalam bola mata putih
            const limit = Math.max(
                0,
                (EYE_GEOMETRY.radius - EYE_GEOMETRY.margin) * eyesWidth - pupilRadius
            );

            // titik tengah bola mata putih di layar
            const whiteX = rect.left + rect.width / 2 - pupil.x + shiftX;
            const whiteY = rect.top + rect.height / 2 - pupil.y + shiftY;

            let offsetX;
            let offsetY;

            if (idle) {
                if (reduceMotion.matches) {
                    offsetX = 0;
                    offsetY = 0;
                } else {
                    // melirik pelan ke sekeliling saat tidak ada gerakan kursor
                    offsetX = Math.sin(t * 0.7 + i * 0.4) * limit * 0.55;
                    offsetY = Math.cos(t * 0.5 + i * 0.4) * limit * 0.45;
                }
            } else {
                const dx = pointer.x - whiteX;
                const dy = pointer.y - whiteY;
                const distance = Math.hypot(dx, dy) || 1;

                // makin jauh kursor, makin penuh pupil bergeser (melandai halus)
                const strength = 1 - Math.exp(-distance / (size * 1.1));

                offsetX = (dx / distance) * limit * strength;
                offsetY = (dy / distance) * limit * strength;
            }

            const targetX = shiftX + offsetX;
            const targetY = shiftY + offsetY;

            pupil.x += (targetX - pupil.x) * follow;
            pupil.y += (targetY - pupil.y) * follow;

            el.style.transform =
                `translate3d(${pupil.x.toFixed(2)}px, ${pupil.y.toFixed(2)}px, 0)`;
        });

        // parallax lingkaran dekorasi
        const parallaxFollow = 1 - Math.exp(-dt * CONFIG.parallaxSpeed);
        parallax.x += (parallax.targetX - parallax.x) * parallaxFollow;
        parallax.y += (parallax.targetY - parallax.y) * parallaxFollow;
        page.style.setProperty("--mx", parallax.x.toFixed(3));
        page.style.setProperty("--my", parallax.y.toFixed(3));

        requestAnimationFrame(frame);
    }

    // Pupil yang mengikuti kursor adalah respons langsung terhadap gerakan user,
    // jadi tetap aktif. Gerakan otomatis (melirik, parallax, kedip) dimatikan
    // saat user memilih "kurangi animasi".
    requestAnimationFrame(frame);


    /* =====================================================
       3. KEDIP MATA
       ===================================================== */
    function blink() {
        if (!eyes || !eyes.animate || document.hidden || reduceMotion.matches) return;

        const animation = eyes.animate(
            [
                { transform: "scaleY(1)" },
                { transform: "scaleY(0.08)", offset: 0.45 },
                { transform: "scaleY(1)" },
            ],
            { duration: 190, easing: "ease-in-out" }
        );

        // kadang berkedip dua kali berturut-turut
        if (Math.random() < 0.25) {
            animation.finished.then(() => setTimeout(blink, 120)).catch(() => {});
        }
    }

    function scheduleBlink() {
        const delay = CONFIG.blinkMin + Math.random() * (CONFIG.blinkMax - CONFIG.blinkMin);
        setTimeout(() => {
            blink();
            scheduleBlink();
        }, delay);
    }

    if (!reduceMotion.matches) scheduleBlink();


    /*
       Tombol Sign In & Sign Up adalah tautan biasa (<a href>) di landing.html,
       jadi langsung berpindah ke login.html / signup.html tanpa perantara script.
    */
})();
