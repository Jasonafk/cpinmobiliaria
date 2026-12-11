// Inicio: presentación del hero, calculadora de terreno y año del pie de página.
document.addEventListener("DOMContentLoaded", function () {

    /* ---------- Hero (3 diapositivas) ---------- */
    var hero = document.getElementById("hero");
    if (hero) {
        var slides = hero.querySelectorAll(".hero-slide");
        var dots = hero.querySelectorAll(".hero-dot");
        var indice = document.getElementById("heroIndex");
        var botonPausa = document.getElementById("heroToggle");
        var actual = 0;
        var temporizador = null;
        var pausadoPorUsuario = false;
        var reducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        var INTERVALO = 7000;

        function mostrar(n) {
            actual = (n + slides.length) % slides.length;
            slides.forEach(function (s, i) {
                var activa = i === actual;
                s.classList.toggle("active", activa);
                s.setAttribute("aria-hidden", activa ? "false" : "true");
                var img = s.querySelector("img");
                if (img && activa) { img.loading = "eager"; }
            });
            dots.forEach(function (d, i) {
                d.classList.toggle("active", i === actual);
                d.setAttribute("aria-current", i === actual ? "true" : "false");
            });
            if (indice) { indice.textContent = "0" + (actual + 1) + " / 0" + slides.length; }
        }

        function detener() { if (temporizador) { clearInterval(temporizador); temporizador = null; } }
        function iniciar() {
            detener();
            if (reducirMovimiento || pausadoPorUsuario) { return; }
            temporizador = setInterval(function () { mostrar(actual + 1); }, INTERVALO);
        }

        dots.forEach(function (d) {
            d.addEventListener("click", function () {
                mostrar(parseInt(d.getAttribute("data-go"), 10));
                iniciar();
            });
        });

        if (botonPausa) {
            if (reducirMovimiento) { pausadoPorUsuario = true; botonPausa.classList.add("paused"); botonPausa.setAttribute("aria-label", "Reanudar la presentación"); }
            botonPausa.addEventListener("click", function () {
                pausadoPorUsuario = !pausadoPorUsuario;
                botonPausa.classList.toggle("paused", pausadoPorUsuario);
                botonPausa.setAttribute("aria-label", pausadoPorUsuario ? "Reanudar la presentación" : "Pausar la presentación");
                iniciar();
            });
        }

        // Se detiene mientras la persona usa el teclado o pasa el cursor por encima
        hero.addEventListener("mouseenter", detener);
        hero.addEventListener("mouseleave", iniciar);
        hero.addEventListener("focusin", detener);
        hero.addEventListener("focusout", iniciar);

        // Deslizar con el dedo en el celular
        var inicioX = null;
        hero.addEventListener("touchstart", function (e) { inicioX = e.touches[0].clientX; }, { passive: true });
        hero.addEventListener("touchend", function (e) {
            if (inicioX === null) { return; }
            var dx = e.changedTouches[0].clientX - inicioX;
            inicioX = null;
            if (Math.abs(dx) > 50) { mostrar(actual + (dx < 0 ? 1 : -1)); iniciar(); }
        }, { passive: true });

        mostrar(0);
        iniciar();
    }

    /* ---------- Calculadora de terreno ---------- */
    var frente = document.getElementById("front");
    var fondo = document.getElementById("depth");
    var salidaM2 = document.getElementById("sqm");
    var salidaV2 = document.getElementById("v2");
    var M2_POR_VARA2 = 0.698896; // mismo factor que la calculadora completa

    function formato(n) {
        return n.toLocaleString("es-SV", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function calcular() {
        var f = parseFloat(frente.value);
        var d = parseFloat(fondo.value);
        if (!isFinite(f) || f < 0) { f = 0; }
        if (!isFinite(d) || d < 0) { d = 0; }
        var m2 = f * d;
        salidaM2.textContent = formato(m2) + " m²";
        salidaV2.textContent = formato(m2 / M2_POR_VARA2) + " v²";
    }

    if (frente && fondo && salidaM2 && salidaV2) {
        frente.addEventListener("input", calcular);
        fondo.addEventListener("input", calcular);
        calcular();
    }

    /* ---------- Año del pie de página ---------- */
    var anio = document.getElementById("anio");
    if (anio) { anio.textContent = new Date().getFullYear(); }
});
