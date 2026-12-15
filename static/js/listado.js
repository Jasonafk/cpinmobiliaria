// Listados (Proyectos y Catálogo): carrusel en cada tarjeta, búsqueda, filtros (tipo, zona, estado) y orden.
document.addEventListener("DOMContentLoaded", function () {

    /* ---------- Videos de YouTube: se cargan solo al tocar (más rápido y más privado) ---------- */
    function ytReproducir(caja) {
        var id = caja.getAttribute("data-yt");
        if (!id || caja.querySelector("iframe")) { return; }
        caja.setAttribute("data-html", caja.innerHTML);
        caja.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0" title="Video de YouTube" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    }
    function ytDetener(contenedor) {
        contenedor.querySelectorAll(".li-yt").forEach(function (caja) {
            if (caja.querySelector("iframe") && caja.hasAttribute("data-html")) {
                caja.innerHTML = caja.getAttribute("data-html");
            }
        });
    }
    document.querySelectorAll(".li-yt").forEach(function (caja) {
        caja.addEventListener("click", function () { ytReproducir(caja); });
        caja.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ytReproducir(caja); } });
    });

    /* ---------- Carrusel de cada tarjeta ---------- */
    document.querySelectorAll(".li-media").forEach(function (media) {
        var pista = media.querySelector(".li-track");
        if (!pista) { return; }
        var total = pista.children.length;
        var actual = 0;
        var contador = media.querySelector(".li-count-n");
        var inicioX = null;

        function ir(n) {
            actual = (n + total) % total;
            pista.style.transform = "translateX(-" + (actual * 100) + "%)";
            if (contador) { contador.textContent = actual + 1; }
            pista.querySelectorAll("video").forEach(function (v, i) { if (i !== actual) { v.pause(); } });
            ytDetener(pista);
        }

        var prev = media.querySelector(".li-prev");
        var next = media.querySelector(".li-next");
        if (prev) { prev.addEventListener("click", function () { ir(actual - 1); }); }
        if (next) { next.addEventListener("click", function () { ir(actual + 1); }); }

        media.addEventListener("touchstart", function (e) { inicioX = e.touches[0].clientX; }, { passive: true });
        media.addEventListener("touchend", function (e) {
            if (inicioX === null || total < 2) { return; }
            var dx = e.changedTouches[0].clientX - inicioX;
            inicioX = null;
            if (Math.abs(dx) > 50) { ir(actual + (dx < 0 ? 1 : -1)); }
        }, { passive: true });
    });

    /* ---------- Búsqueda, filtro y orden ---------- */
    var lista = document.querySelector(".li-lista");
    if (!lista) { return; }
    var tarjetas = Array.prototype.slice.call(lista.querySelectorAll(".li-card"));
    var buscar = document.getElementById("li-buscar");
    var grupos = document.querySelectorAll("[data-filtro]");   // Tipo, Zona, Estado...
    var radios = document.querySelectorAll("[data-filtro] input[type=radio]");
    var botonesOrden = document.querySelectorAll(".li-orden button");
    var total = document.getElementById("li-total");
    var totalTxt = document.getElementById("li-total-txt");
    var vacio = document.getElementById("li-vacio");
    var orden = "recientes";
    var plural = totalTxt ? totalTxt.textContent : "resultados";

    function normalizar(t) {
        return (t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    }

    function aplicar() {
        var q = normalizar(buscar ? buscar.value.trim() : "");
        var elegidos = {};
        grupos.forEach(function (g) {
            var r = g.querySelector("input:checked");
            if (r && r.value) { elegidos[g.getAttribute("data-filtro")] = r.value; }
        });

        var ordenadas = tarjetas.slice().sort(function (a, b) {
            if (orden === "nombre") {
                return normalizar(a.dataset.titulo).localeCompare(normalizar(b.dataset.titulo), "es");
            }
            var d = (parseInt(a.dataset.ts, 10) || 0) - (parseInt(b.dataset.ts, 10) || 0);
            return orden === "antiguos" ? d : -d;
        });

        var visibles = 0;
        ordenadas.forEach(function (t) {
            lista.appendChild(t);
            var ok = normalizar(t.dataset.texto).indexOf(q) !== -1;
            Object.keys(elegidos).forEach(function (clave) {
                if ((t.getAttribute("data-f-" + clave) || "") !== elegidos[clave]) { ok = false; }
            });
            t.hidden = !ok;
            if (ok) { visibles++; }
        });

        if (total) { total.textContent = visibles; }
        if (totalTxt) { totalTxt.textContent = visibles === 1 ? plural.replace(/(ad)es$/, "$1").replace(/s$/, "") : plural; }
        if (vacio) { vacio.hidden = !(tarjetas.length > 0 && visibles === 0); }
    }

    function limpiar() {
        if (buscar) { buscar.value = ""; }
        radios.forEach(function (r) { r.checked = r.value === ""; });
        aplicar();
    }

    if (buscar) { buscar.addEventListener("input", aplicar); }
    radios.forEach(function (r) { r.addEventListener("change", aplicar); });
    botonesOrden.forEach(function (b) {
        b.addEventListener("click", function () {
            orden = b.getAttribute("data-orden");
            botonesOrden.forEach(function (x) { x.classList.toggle("active", x === b); });
            aplicar();
        });
    });
    ["li-limpiar", "li-limpiar2"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) { el.addEventListener("click", limpiar); }
    });

    aplicar();
});
