// Panel de administración: zonas de arrastrar y soltar, contadores, confirmación de borrado y estado de envío.
document.addEventListener("DOMContentLoaded", function () {

    /* ---------- Avisos que se pueden cerrar ---------- */
    document.querySelectorAll(".ad-flash-x").forEach(function (b) {
        b.addEventListener("click", function () { b.closest(".ad-flash").remove(); });
    });

    /* ---------- Confirmar antes de eliminar ---------- */
    document.querySelectorAll("form[data-confirmar]").forEach(function (f) {
        f.addEventListener("submit", function (e) {
            if (!window.confirm(f.getAttribute("data-confirmar"))) { e.preventDefault(); }
        });
    });

    /* ---------- Mensajes: se marcan como leídos al abrirlos ---------- */
    document.querySelectorAll("details.ad-msg.nuevo").forEach(function (d) {
        d.addEventListener("toggle", function () {
            if (!d.open || d.getAttribute("data-leido") === "1") { return; }
            d.setAttribute("data-leido", "1");
            var datos = new FormData(); datos.append("valor", "1");
            fetch(d.getAttribute("data-leido-url"), { method: "POST", body: datos, headers: { "X-Requested-With": "fetch" } })
                .then(function (r) { return r.json(); })
                .then(function (r) {
                    d.classList.remove("nuevo");
                    document.querySelectorAll("[data-contador-sin-leer]").forEach(function (el) {
                        el.textContent = r.sin_leer; if (!r.sin_leer && el.classList.contains("ad-nuevos")) { el.remove(); }
                    });
                }).catch(function () {});
        });
    });

    /* ---------- Contador de caracteres / palabras ---------- */
    document.querySelectorAll("[data-contar]").forEach(function (el) {
        var max = el.getAttribute("data-contar");
        var info = document.createElement("p");
        info.className = "ad-count";
        el.insertAdjacentElement("afterend", info);
        function act() { info.textContent = el.value.length + " / " + max; }
        el.addEventListener("input", act); act();
    });
    var texto = document.querySelector("[data-palabras]");
    var infoPal = document.getElementById("info-palabras");
    if (texto && infoPal) {
        var actPal = function () {
            var n = texto.value.trim() ? texto.value.trim().split(/\s+/).length : 0;
            var min = Math.max(1, Math.round(n / 200));
            infoPal.textContent = n + " palabra" + (n === 1 ? "" : "s") + (n ? " · lectura de ~" + min + " min" : "");
        };
        texto.addEventListener("input", actPal); actPal();
    }

    /* ---------- Zonas de archivos ---------- */
    function esVideo(f) { return /^video\//.test(f.type) || /\.(mp4|mov|webm|ogg|m4v)$/i.test(f.name); }

    document.querySelectorAll("[data-drop]").forEach(function (zona) {
        var input = zona.querySelector(".ad-drop-input");
        var lista = zona.querySelector(".ad-previews");
        var medidor = zona.querySelector(".ad-meter");
        var txt = zona.querySelector(".ad-meter-txt");
        var multi = zona.hasAttribute("data-multi");
        var maxMB = parseFloat(zona.getAttribute("data-max-mb")) || 0;
        var archivos = [];
        var urls = [];

        function sincronizar() {
            var dt = new DataTransfer();
            archivos.forEach(function (f) { dt.items.add(f); });
            input.files = dt.files;
        }

        function pintar() {
            urls.forEach(function (u) { URL.revokeObjectURL(u); });
            urls = [];
            lista.innerHTML = "";
            archivos.forEach(function (f, i) {
                var u = URL.createObjectURL(f); urls.push(u);
                var caja = document.createElement("div");
                caja.className = "ad-prev";
                if (esVideo(f)) {
                    caja.innerHTML = '<video src="' + u + '#t=0.1" muted preload="metadata"></video><span class="ad-prev-v"><ion-icon name="videocam-outline"></ion-icon> Video</span>';
                } else {
                    caja.innerHTML = '<img src="' + u + '" alt="">';
                }
                var n = document.createElement("span");
                n.className = "ad-prev-n"; n.textContent = f.name;
                caja.appendChild(n);
                if (i === 0 && multi) {
                    var t = document.createElement("span"); t.className = "ad-tag"; t.textContent = "Portada"; caja.appendChild(t);
                }
                var x = document.createElement("button");
                x.type = "button"; x.className = "ad-prev-x"; x.setAttribute("aria-label", "Quitar " + f.name); x.innerHTML = "&times;";
                x.addEventListener("click", function () { archivos.splice(i, 1); sincronizar(); pintar(); });
                caja.appendChild(x);
                lista.appendChild(caja);
            });
            peso();
        }

        function peso() {
            if (!medidor) { return true; }
            if (!archivos.length) { medidor.hidden = true; txt.hidden = true; return true; }
            var mb = archivos.reduce(function (s, f) { return s + f.size; }, 0) / 1048576;
            var pct = Math.min(100, (mb / maxMB) * 100);
            var excede = mb > maxMB;
            medidor.hidden = false; txt.hidden = false;
            medidor.firstElementChild.style.width = pct + "%";
            medidor.classList.toggle("excede", excede);
            txt.classList.toggle("excede", excede);
            txt.textContent = excede
                ? mb.toFixed(1) + " MB: supera el máximo de " + maxMB + " MB. Comprime el video o quita archivos."
                : mb.toFixed(1) + " MB de " + maxMB + " MB permitidos · " + archivos.length + " archivo" + (archivos.length === 1 ? "" : "s");
            return !excede;
        }
        zona.pesoValido = peso;

        function agregar(nuevos) {
            nuevos = Array.prototype.slice.call(nuevos);
            archivos = multi ? archivos.concat(nuevos) : nuevos.slice(0, 1);
            sincronizar(); pintar();
        }

        input.addEventListener("change", function () {
            // el diálogo reemplaza la selección del input: se fusiona con lo ya elegido
            var elegidos = Array.prototype.slice.call(input.files);
            if (multi) {
                var previos = archivos.filter(function (a) {
                    return !elegidos.some(function (e) { return e.name === a.name && e.size === a.size; });
                });
                archivos = previos.concat(elegidos);
                sincronizar();
            } else { archivos = elegidos.slice(0, 1); }
            pintar();
        });
        ["dragenter", "dragover"].forEach(function (ev) {
            zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.add("arrastrando"); });
        });
        ["dragleave", "drop"].forEach(function (ev) {
            zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.remove("arrastrando"); });
        });
        zona.addEventListener("drop", function (e) {
            if (e.dataTransfer && e.dataTransfer.files.length) { agregar(e.dataTransfer.files); }
        });
    });

    /* ---------- Envío: validación sencilla y estado "guardando" ---------- */
    document.querySelectorAll("form.ad-form").forEach(function (form) {
        var boton = form.querySelector('button[type="submit"]');
        var etiqueta = boton ? boton.querySelector("span") : null;
        var original = etiqueta ? etiqueta.textContent : "";

        form.addEventListener("submit", function (e) {
            var primero = null;
            form.querySelectorAll("[required]").forEach(function (c) {
                var vacio = c.type === "file" ? !c.files.length : !c.value.trim();
                c.classList.toggle("invalido", vacio);
                if (vacio && !primero) { primero = c; }
            });
            // Formularios que exigen al menos una foto, un video o un enlace de YouTube
            if (!primero && form.hasAttribute("data-media-minimo")) {
                var hayArchivos = Array.prototype.some.call(form.querySelectorAll('input[type="file"]:not([name="logo"])'), function (i) { return i.files.length; });
                var yt = form.querySelector('textarea[name="youtube"]');
                if (!hayArchivos && !(yt && yt.value.trim())) {
                    e.preventDefault();
                    var z = form.querySelector(".ad-drop-zone");
                    if (z) { z.scrollIntoView({ behavior: "smooth", block: "center" }); }
                    window.alert("Agrega al menos una foto, un video o un enlace de YouTube.");
                    return;
                }
            }
            var pesoMal = false;
            form.querySelectorAll("[data-drop]").forEach(function (z) { if (z.pesoValido && !z.pesoValido()) { pesoMal = true; } });

            if (primero) {
                e.preventDefault();
                (primero.type === "file" ? primero.closest("[data-drop]").querySelector(".ad-drop-zone") : primero).scrollIntoView({ behavior: "smooth", block: "center" });
                if (primero.type !== "file") { primero.focus(); }
                window.alert(primero.type === "file" ? "Elige al menos un archivo para continuar." : "Completa los campos obligatorios para continuar.");
                return;
            }
            if (pesoMal) { e.preventDefault(); window.alert("Los archivos superan el máximo permitido. Comprime el video o quita archivos."); return; }

            if (boton) {
                boton.disabled = true;
                if (etiqueta) { etiqueta.textContent = form.getAttribute("data-guardar") || "Guardando…"; }
            }
        });
        form.addEventListener("input", function (e) { if (e.target.classList) { e.target.classList.remove("invalido"); } });
        // Si vuelve atrás desde el navegador, se reactiva el botón
        window.addEventListener("pageshow", function () {
            if (boton) { boton.disabled = false; if (etiqueta) { etiqueta.textContent = original; } }
        });
    });
});

/* ---------- Avance de obra: deslizador + número (formulario de proyecto y panel) ---------- */
document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-avance]").forEach(function (caja) {
        var rango = caja.querySelector('input[type="range"]');
        var numero = caja.querySelector("[data-avance-n]");
        var barra = caja.querySelector(".ad-avance-barra span");
        var activar = caja.querySelector("[data-avance-on]");
        function pintar() {
            var v = rango.value;
            if (numero) { numero.textContent = v; }
            if (barra) { barra.style.width = v + "%"; }
            rango.setAttribute("aria-valuetext", v + " por ciento");
        }
        function estado() {
            var on = !activar || activar.checked;
            rango.disabled = !on;
            caja.classList.toggle("apagado", !on);
        }
        rango.addEventListener("input", pintar);
        if (activar) { activar.addEventListener("change", estado); }
        pintar(); estado();
    });
});
