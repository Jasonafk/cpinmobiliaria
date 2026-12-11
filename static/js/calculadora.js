// Calculadora de superficie de CP MÁS: convierte unidades y calcula el área de un terreno (se actualiza al escribir).
(function () {
    "use strict";

    // Factores: cuántos m² vale 1 de cada unidad
    var M2 = { m2: 1, v2: 0.698896, ft2: 0.092903, mz: 6988.96 };
    var NOMBRE = { m2: "m²", v2: "v²", ft2: "ft²", mz: "manzanas" };
    var LARGO = { m2: "metros cuadrados", v2: "varas cuadradas", ft2: "pies cuadrados", mz: "manzanas" };
    var ORDEN = ["m2", "v2", "ft2", "mz"];

    function $(id) { return document.getElementById(id); }

    function fmt(n) {
        var a = Math.abs(n);
        if (a === 0) { return "0"; }
        if (a < 1) { return n.toLocaleString("es-SV", { maximumSignificantDigits: 4 }); }   // valores pequeños: no perder cifras
        return n.toLocaleString("es-SV", { maximumFractionDigits: a >= 100 ? 2 : 3 });
    }

    function leer(id) {
        var v = $(id).value.trim();
        if (v === "") { return { vacio: true }; }
        var n = parseFloat(v);
        if (isNaN(n) || n < 0) { return { error: true }; }
        return { n: n };
    }

    function pintarTiles(contenedor, m2, resaltar) {
        contenedor.innerHTML = "";
        ORDEN.forEach(function (u) {
            var d = document.createElement("div");
            d.className = "cal-tile" + (u === resaltar ? " activo" : "");
            var num = document.createElement("strong");
            num.textContent = m2 === null ? "—" : fmt(m2 / M2[u]);
            var uni = document.createElement("span");
            uni.textContent = LARGO[u];
            d.appendChild(num); d.appendChild(uni);
            contenedor.appendChild(d);
        });
    }

    function mostrarError(id, msg) {
        var e = $(id);
        e.textContent = msg || "";
        e.hidden = !msg;
    }

    /* ---------- Convertir ---------- */
    var ultimoTexto = "";
    function convertir() {
        var lectura = leer("valor");
        var desde = $("unidad-origen").value, hacia = $("unidad-destino").value;
        var copiar = $("cal-copiar");
        mostrarError("error-convertir", lectura.error ? "Escribe un número mayor o igual a 0." : "");

        if (lectura.vacio || lectura.error) {
            $("res-principal").textContent = "—";
            $("res-unidad").textContent = lectura.error ? "Revisa el valor escrito" : "Escribe un valor para ver el resultado";
            copiar.hidden = true;
            pintarTiles($("tiles-convertir"), null, hacia);
            return;
        }
        var m2 = lectura.n * M2[desde];
        var res = m2 / M2[hacia];
        $("res-principal").textContent = fmt(res);
        $("res-unidad").textContent = LARGO[hacia] + " (" + fmt(lectura.n) + " " + NOMBRE[desde] + ")";
        ultimoTexto = fmt(res) + " " + NOMBRE[hacia];
        copiar.hidden = false;
        pintarTiles($("tiles-convertir"), m2, hacia);
    }

    ["valor", "unidad-origen", "unidad-destino"].forEach(function (id) {
        $(id).addEventListener("input", convertir);
        $(id).addEventListener("change", convertir);
    });

    $("cal-swap").addEventListener("click", function () {
        var a = $("unidad-origen"), b = $("unidad-destino"), t = a.value;
        a.value = b.value; b.value = t;
        convertir();
    });

    $("cal-copiar").addEventListener("click", function () {
        var boton = this, etiqueta = boton.querySelector("span");
        function listo() { etiqueta.textContent = "Copiado"; setTimeout(function () { etiqueta.textContent = "Copiar"; }, 1600); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(ultimoTexto).then(listo, function () { etiqueta.textContent = "No se pudo copiar"; });
        } else {
            var t = document.createElement("textarea");
            t.value = ultimoTexto; document.body.appendChild(t); t.select();
            try { document.execCommand("copy"); listo(); } catch (e) { etiqueta.textContent = "No se pudo copiar"; }
            document.body.removeChild(t);
        }
    });

    /* ---------- Área ---------- */
    function area() {
        var f = leer("frente"), g = leer("fondo");
        var hayError = f.error || g.error;
        mostrarError("error-area", hayError ? "Escribe medidas mayores o iguales a 0." : "");
        if (f.vacio || g.vacio || hayError) {
            $("area-principal").textContent = "—";
            $("area-unidad").textContent = hayError ? "Revisa las medidas escritas" : "Escribe el frente y el fondo";
            pintarTiles($("tiles-area"), null, "m2");
            return;
        }
        var m2 = f.n * g.n;
        $("area-principal").textContent = fmt(m2);
        $("area-unidad").textContent = "metros cuadrados (" + fmt(f.n) + " m × " + fmt(g.n) + " m)";
        pintarTiles($("tiles-area"), m2, "m2");
    }
    ["frente", "fondo"].forEach(function (id) { $(id).addEventListener("input", area); });

    /* ---------- Pestañas (con flechas del teclado) ---------- */
    var tabs = [$("tab-convertir"), $("tab-area")];
    function activar(i, enfocar) {
        tabs.forEach(function (t, k) {
            var on = k === i;
            t.setAttribute("aria-selected", on ? "true" : "false");
            t.tabIndex = on ? 0 : -1;
            $(t.getAttribute("aria-controls")).hidden = !on;
        });
        if (enfocar) { tabs[i].focus(); }
    }
    tabs.forEach(function (t, i) {
        t.addEventListener("click", function () { activar(i, false); });
        t.addEventListener("keydown", function (e) {
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); activar((i + 1) % tabs.length, true); }
        });
    });

    convertir();
    area();
})();
