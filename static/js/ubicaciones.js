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

    var esAdmin = contenedor.getAttribute("data-admin") === "si";

    function tarjeta(l, i) {
        var h = '<div class="ub-popup">';
        if (l.foto) { h += '<img class="ub-popup-img" src="' + esc(l.foto) + '" alt="" loading="lazy">'; }
        h += '<div class="ub-popup-body"><span class="ub-popup-tipo">' + esc(l.tipo) + '</span>' +
             '<strong>' + esc(l.nombre) + '</strong>';
        if (l.descripcion) { h += '<p>' + esc(l.descripcion) + '</p>'; }
        h += '<div class="ub-popup-acc">' +
             '<a class="ub-b" href="https://www.google.com/maps/dir/?api=1&destination=' + l.lat + ',' + l.lng + '" target="_blank" rel="noopener">Cómo llegar</a>';
        if (l.enlace && l.enlace_texto) { h += '<a class="ub-b alt" href="' + esc(l.enlace) + '">' + esc(l.enlace_texto) + '</a>'; }
        h += '</div>';
        if (esAdmin) {
            h += '<div class="ub-popup-adm"><button type="button" data-accion="editar" data-i="' + i + '">Editar</button>' +
                 '<button type="button" data-accion="eliminar" data-i="' + i + '" class="peligro">Eliminar</button></div>';
        }
        return h + '</div></div>';
    }

    var marcadores = lugares.map(function (l, i) {
        var m = L.marker([l.lat, l.lng], { icon: icono, title: l.nombre, alt: l.nombre }).addTo(mapa);
        m.bindPopup(tarjeta(l, i), { maxWidth: 300, minWidth: 250, className: "ub-popup-wrap", autoPanPadding: [30, 30] });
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

    /* ================= Administración sobre el mapa ================= */
    var panel = document.getElementById("ub-panel");
    if (esAdmin && panel) {
        var iconoNuevo = L.divIcon({ className: "ub-marker nuevo", html: "<span></span>", iconSize: [34, 44], iconAnchor: [17, 42] });
        var campos = {
            lat: document.getElementById("ub-lat"), lng: document.getElementById("ub-lng"),
            nombre: document.getElementById("ub-nombre"), tipo: document.getElementById("ub-tipo"),
            desc: document.getElementById("ub-desc"), img: document.getElementById("ub-img"),
            enlace: document.getElementById("ub-enlace")
        };
        var txtCoords = document.getElementById("ub-coords");
        var errorBox = document.getElementById("ub-error");
        var titulo = document.getElementById("ub-panel-titulo");
        var ayudaImg = document.getElementById("ub-img-ayuda");
        var pin = null;          // marcador de vista previa (arrastrable)
        var editando = -1;       // índice del lugar que se edita, o -1

        function mostrarError(t) { errorBox.textContent = t || ""; errorBox.hidden = !t; }

        function colocarPin(latlng) {
            if (!pin) {
                pin = L.marker(latlng, { icon: iconoNuevo, draggable: true, zIndexOffset: 1000 }).addTo(mapa);
                pin.on("dragend", function () { colocarPin(pin.getLatLng()); });
            } else { pin.setLatLng(latlng); }
            campos.lat.value = latlng.lat.toFixed(6);
            campos.lng.value = latlng.lng.toFixed(6);
            txtCoords.textContent = "Pin colocado (" + latlng.lat.toFixed(4) + ", " + latlng.lng.toFixed(4) + "). Arrástralo para ajustarlo.";
            mostrarError("");
        }

        function limpiarPin() { if (pin) { mapa.removeLayer(pin); pin = null; } }

        function cerrarPanel() {
            panel.hidden = true;
            contenedor.classList.remove("colocando");
            limpiarPin();
            if (editando >= 0 && marcadores[editando]) { marcadores[editando].addTo(mapa); }
            editando = -1;
        }

        function abrirPanel(i) {
            cerrarPanel();
            mapa.closePopup();
            panel.reset();
            mostrarError("");
            campos.lat.value = ""; campos.lng.value = "";
            ayudaImg.hidden = true;
            if (i >= 0) {
                var l = lugares[i];
                editando = i;
                titulo.textContent = "Editar ubicación";
                panel.action = l.editar_url;
                campos.nombre.value = l.nombre; campos.tipo.value = l.tipo; campos.desc.value = l.descripcion;
                campos.enlace.value = l.enlace || "";
                ayudaImg.hidden = !l.foto;
                mapa.removeLayer(marcadores[i]);
                colocarPin(L.latLng(l.lat, l.lng));
                mapa.flyTo([l.lat, l.lng], Math.max(mapa.getZoom(), 12), { duration: .8 });
            } else {
                titulo.textContent = "Nueva ubicación";
                panel.action = panel.getAttribute("data-nueva");
                txtCoords.textContent = "Haz clic en el mapa para colocar el pin.";
            }
            panel.hidden = false;
            contenedor.classList.add("colocando");
            campos.nombre.focus({ preventScroll: true });
        }

        mapa.on("click", function (e) { if (!panel.hidden) { colocarPin(e.latlng); } });

        document.getElementById("ub-nuevo").addEventListener("click", function () { abrirPanel(-1); contenedor.scrollIntoView({ behavior: "smooth", block: "center" }); });
        document.getElementById("ub-cerrar").addEventListener("click", cerrarPanel);
        document.getElementById("ub-cancelar").addEventListener("click", cerrarPanel);

        panel.addEventListener("submit", function (e) {
            if (!campos.lat.value || !campos.lng.value) { e.preventDefault(); mostrarError("Haz clic en el mapa para colocar el pin."); return; }
            if (!campos.nombre.value.trim()) { e.preventDefault(); mostrarError("Escribe el nombre de la ubicación."); campos.nombre.focus(); return; }
            var b = document.getElementById("ub-guardar"); b.disabled = true; b.textContent = "Guardando…";
        });

        // Botones "Editar" / "Eliminar" dentro de la tarjeta (se crean al abrir cada popup)
        contenedor.addEventListener("click", function (e) {
            var b = e.target.closest ? e.target.closest("[data-accion]") : null;
            if (!b) { return; }
            var i = parseInt(b.getAttribute("data-i"), 10);
            var l = lugares[i];
            if (!l) { return; }
            if (b.getAttribute("data-accion") === "editar") { abrirPanel(i); return; }
            if (window.confirm("¿Eliminar «" + l.nombre + "» del mapa?")) {
                var f = document.getElementById("ub-eliminar-form");
                f.action = l.eliminar_url; f.submit();
            }
        });
    }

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
