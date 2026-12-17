
// =====================================
// SEHATI - INTERACTIVE MASCOT EYES
// =====================================

// Mengambil elemen maskot dan pupil
const mascot = document.getElementById("landingMascot");
const eyes = document.querySelector(".mascot-eyes");
const pupils = document.querySelectorAll(".pupil");

// Pastikan elemen tersedia
if (mascot && eyes && pupils.length > 0) {

    // Mata mengikuti gerakan kursor
    document.addEventListener("mousemove", function (event) {

        const rect = eyes.getBoundingClientRect();

        // Titik tengah area mata
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        // Arah gerakan kursor
        const directionX = (event.clientX - centerX) / (rect.width / 2);
        const directionY = (event.clientY - centerY) / (rect.height / 2);

        // Batas gerakan pupil
        const moveX = Math.max(-7, Math.min(7, directionX * 7));
        const moveY = Math.max(-7, Math.min(7, directionY * 7));

        // Gerakkan kedua pupil
        pupils.forEach(function (pupil) {
            pupil.style.transform =
                `translate(${moveX}px, ${moveY}px)`;
        });
    });

    // Kembalikan pupil ke posisi awal
    document.addEventListener("mouseleave", function () {
        pupils.forEach(function (pupil) {
            pupil.style.transform = "translate(0, 0)";
        });
    });
}
