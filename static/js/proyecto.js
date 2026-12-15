/* Página de un proyecto: visor de fotos y videos a pantalla completa. */
(function () {
    var visor = document.getElementById("pd-visor");
    if (!visor) { return; }

    var media = [];
    try { media = JSON.parse(visor.getAttribute("data-media") || "[]"); } catch (e) { media = []; }
    var uploads = visor.getAttribute("data-uploads") || "";
    var caja = document.getElementById("pd-visor-media");
    var contador = document.getElementById("pd-visor-n");
    var actual = 0;
    var origen = null;
    var VIDEO = /\.(mp4|webm|mov|ogg)$/i;

    if (media.length < 2) { visor.classList.add("uno"); }

    function crear(nombre) {
        var el;
        if (nombre.indexOf("yt:") === 0) {
            el = document.createElement("iframe");
            el.src = "https://www.youtube-nocookie.com/embed/" + nombre.slice(3) + "?rel=0&autoplay=1";
            el.title = "Video de YouTube";
            el.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
            el.allowFullscreen = true;
        } else if (VIDEO.test(nombre)) {
            el = document.createElement("video");
            el.src = uploads + nombre;
            el.controls = true;
            el.playsInline = true;
            el.autoplay = true;
        } else {
            el = document.createElement("img");
            el.src = uploads + nombre;
            el.alt = "Foto " + (actual + 1) + " de " + media.length;
        }
        return el;
    }

    function mostrar(i) {
        actual = (i + media.length) % media.length;
        caja.innerHTML = "";              // quita el anterior (y detiene su video)
        caja.appendChild(crear(media[actual]));
        contador.textContent = (actual + 1) + " / " + media.length;
    }

    function abrir(i) {
        origen = document.activeElement;
        visor.hidden = false;
        document.body.classList.add("pd-visor-abierto");
        mostrar(i);
        visor.querySelector("[data-cerrar]").focus();
    }

    function cerrar() {
        visor.hidden = true;
        caja.innerHTML = "";
        document.body.classList.remove("pd-visor-abierto");
        if (origen && origen.focus) { origen.focus(); }
    }

    document.querySelectorAll("[data-abrir]").forEach(function (b) {
        b.addEventListener("click", function () { abrir(parseInt(b.getAttribute("data-abrir"), 10) || 0); });
    });
    visor.querySelector("[data-cerrar]").addEventListener("click", cerrar);
    visor.querySelectorAll("[data-mover]").forEach(function (b) {
        b.addEventListener("click", function () { mostrar(actual + parseInt(b.getAttribute("data-mover"), 10)); });
    });
    // Clic en el fondo oscuro = cerrar
    visor.addEventListener("click", function (e) { if (e.target === visor || e.target === caja) { cerrar(); } });

    document.addEventListener("keydown", function (e) {
        if (visor.hidden) { return; }
        if (e.key === "Escape") { cerrar(); }
        else if (e.key === "ArrowRight" && media.length > 1) { mostrar(actual + 1); }
        else if (e.key === "ArrowLeft" && media.length > 1) { mostrar(actual - 1); }
        else if (e.key === "Tab") {
            // Mantiene el foco dentro del visor
            var f = Array.prototype.filter.call(visor.querySelectorAll("button, iframe, video"), function (x) { return x.offsetParent !== null; });
            if (!f.length) { return; }
            var i = f.indexOf(document.activeElement);
            if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
            else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
        }
    });

    // Deslizar con el dedo en celular
    var x0 = null;
    caja.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    caja.addEventListener("touchend", function (e) {
        if (x0 === null || media.length < 2) { return; }
        var dx = e.changedTouches[0].clientX - x0;
        if (Math.abs(dx) > 50) { mostrar(actual + (dx < 0 ? 1 : -1)); }
        x0 = null;
    });
})();

/* Mapa pequeño de «Entorno» (solo si el proyecto tiene un pin en Ubicaciones). */
window.addEventListener("load", function () {
    var caja = document.getElementById("pd-mapa");
    if (!caja) { return; }
    if (typeof L === "undefined") {
        caja.style.height = "auto";
        caja.innerHTML = '<p class="pd-mapa-error">No se pudo cargar el mapa. Usa «Cómo llegar».</p>';
        return;
    }
    var lat = parseFloat(caja.getAttribute("data-lat"));
    var lng = parseFloat(caja.getAttribute("data-lng"));
    var mapa = L.map(caja, { scrollWheelZoom: false, zoomControl: true, attributionControl: true }).setView([lat, lng], 14);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(mapa);
    var icono = L.divIcon({ className: "pd-pin", html: "<span></span>", iconSize: [34, 44], iconAnchor: [17, 42] });
    L.marker([lat, lng], { icon: icono, title: caja.getAttribute("data-nombre"), alt: caja.getAttribute("data-nombre") }).addTo(mapa);
});
