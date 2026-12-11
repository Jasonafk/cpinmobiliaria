// Ubicaciones: mapa de El Salvador con Leaflet + OpenStreetMap.
document.addEventListener("DOMContentLoaded", function () {
    var contenedor = document.getElementById("mapa");
    var aviso = document.getElementById("ub-sin-mapa");
    if (!contenedor) { return; }

    // Si la librería del mapa no cargó, mostramos un aviso en lugar de un cuadro vacío
    if (typeof L === "undefined") {
        contenedor.hidden = true;
        if (aviso) { aviso.hidden = false; }
        return;
    }

    var lugares = [];
    try { lugares = JSON.parse(contenedor.getAttribute("data-lugares") || "[]"); } catch (e) { lugares = []; }

    // Vista general de El Salvador
    var CENTRO = [13.7942, -88.8965];
    var ZOOM_PAIS = 9;
    var PAIS = L.latLngBounds([13.1, -90.2], [14.5, -87.6]);         // El Salvador completo
    var LIMITES = L.latLngBounds([12.7, -90.4], [14.8, -87.3]);   // no deja salirse mucho del país

    var mapa = L.map(contenedor, {
        center: CENTRO,
        zoom: ZOOM_PAIS,
        minZoom: 7,
        maxBounds: LIMITES,
        maxBoundsViscosity: 0.85,
        scrollWheelZoom: false          // se activa al hacer clic, para no atrapar el scroll de la página
    });

    mapa.fitBounds(PAIS, { padding: [8, 8] });   // al abrir, se ve todo el país

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(mapa);

    mapa.on("click", function () { mapa.scrollWheelZoom.enable(); });
    mapa.on("mouseout", function () { mapa.scrollWheelZoom.disable(); });

    // Marcador con los colores de la marca (sin imágenes externas)
    var icono = L.divIcon({
        className: "ub-marker",
        html: '<span></span>',
        iconSize: [34, 44],
        iconAnchor: [17, 42],
        popupAnchor: [0, -38]
    });

    function esc(t) {
        var d = document.createElement("div");
        d.textContent = t == null ? "" : t;
        return d.innerHTML;
    }

    var marcadores = lugares.map(function (l) {
        var m = L.marker([l.lat, l.lng], { icon: icono, title: l.nombre, alt: l.nombre }).addTo(mapa);
        m.bindPopup(
            '<div class="ub-popup"><strong>' + esc(l.nombre) + '</strong>' +
            '<span>' + esc(l.tipo) + '</span>' +
            '<p>' + esc(l.descripcion) + '</p>' +
            '<a href="https://www.google.com/maps/dir/?api=1&destination=' + l.lat + ',' + l.lng + '" target="_blank" rel="noopener">Cómo llegar</a></div>'
        );
        return m;
    });

    // Lista lateral: al elegir un lugar, el mapa se acerca y abre su ficha
    document.querySelectorAll(".ub-item").forEach(function (btn) {
        btn.addEventListener("click", function () {
            var i = parseInt(btn.getAttribute("data-i"), 10);
            var l = lugares[i];
            if (!l) { return; }
            mapa.flyTo([l.lat, l.lng], 14, { duration: 1.1 });
            marcadores[i].openPopup();
            document.querySelectorAll(".ub-item").forEach(function (b) { b.classList.toggle("active", b === btn); });
            contenedor.scrollIntoView({ behavior: "smooth", block: "center" });
        });
    });

    var reset = document.getElementById("ub-reset");
    if (reset) {
        reset.addEventListener("click", function () {
            mapa.closePopup();
            mapa.flyToBounds(PAIS, { padding: [8, 8], duration: 1 });
            document.querySelectorAll(".ub-item").forEach(function (b) { b.classList.remove("active"); });
        });
    }

    // Si el contenedor cambia de tamaño (celular girado, etc.), el mapa se reajusta
    window.addEventListener("resize", function () { mapa.invalidateSize(); });
});
