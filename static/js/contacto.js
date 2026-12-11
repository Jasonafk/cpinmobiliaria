// Contacto: validación en línea, formato del teléfono y envío sin recargar (Formspree).
document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulario-contacto");
    if (!form) { return; }
    form.noValidate = true;   // con JS usamos nuestros mensajes; sin JS queda la validación del navegador

    var campos = {
        nombre: document.getElementById("nombre"),
        numero: document.getElementById("numero"),
        email: document.getElementById("email"),
        mensaje: document.getElementById("mensaje")
    };
    var estado = document.getElementById("ct-estado");
    var boton = document.getElementById("ct-enviar");
    var textoBoton = boton.querySelector(".ct-enviar-txt");
    var zonaForm = document.getElementById("ct-form-zona");
    var exito = document.getElementById("ct-exito");
    var contador = document.getElementById("ct-n");

    /* ---------- Reglas ---------- */
    function soloDigitosTel(v) { return v.replace(/\D/g, ""); }

    function telefonoValido(v) {
        var d = soloDigitosTel(v);
        if (d.indexOf("503") === 0 && d.length === 11) { d = d.slice(3); }
        return d.length === 8;
    }

    var reglas = {
        nombre: function (v) {
            if (v.trim().length < 3) { return "Escribe tu nombre completo."; }
            return "";
        },
        numero: function (v) {
            if (!v.trim()) { return "Escribe tu número de teléfono."; }
            if (!telefonoValido(v)) { return "Ingresa un número de 8 dígitos (con o sin +503)."; }
            return "";
        },
        email: function (v) {
            if (!v.trim()) { return "Escribe tu correo electrónico."; }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())) { return "Revisa el formato, por ejemplo: nombre@correo.com"; }
            return "";
        },
        mensaje: function (v) {
            if (v.trim().length < 10) { return "Cuéntanos un poco más (mínimo 10 caracteres)."; }
            return "";
        }
    };

    function mostrarError(nombre, msg) {
        var campo = campos[nombre];
        var caja = campo.closest(".ct-field");
        var p = document.getElementById("err-" + nombre);
        if (p) { p.textContent = msg; }
        caja.classList.toggle("tiene-error", !!msg);
        campo.setAttribute("aria-invalid", msg ? "true" : "false");
    }

    function validar(nombre) {
        var msg = reglas[nombre](campos[nombre].value);
        mostrarError(nombre, msg);
        return !msg;
    }

    Object.keys(campos).forEach(function (n) {
        campos[n].addEventListener("blur", function () { validar(n); });
        campos[n].addEventListener("input", function () {
            if (campos[n].closest(".ct-field").classList.contains("tiene-error")) { validar(n); }
        });
    });

    /* ---------- Teléfono: "7123 4567" mientras escribe ---------- */
    campos.numero.addEventListener("input", function () {
        var v = campos.numero.value;
        var conPrefijo = /^\s*\+/.test(v);
        var d = soloDigitosTel(v);
        if (conPrefijo || (d.indexOf("503") === 0 && d.length > 8)) {
            if (d.length <= 3 && "503".indexOf(d) === 0) {
                campos.numero.value = "+" + d;          // aún escribiendo el prefijo
                return;
            }
            if (d.indexOf("503") === 0) { d = d.slice(3); }
            d = d.slice(0, 8);
            campos.numero.value = "+503 " + (d.length > 4 ? d.slice(0, 4) + " " + d.slice(4) : d);
        } else {
            d = d.slice(0, 8);
            campos.numero.value = d.length > 4 ? d.slice(0, 4) + " " + d.slice(4) : d;
        }
    });

    /* ---------- Contador del mensaje ---------- */
    campos.mensaje.addEventListener("input", function () { contador.textContent = campos.mensaje.value.length; });

    /* ---------- Aviso general ---------- */
    function aviso(tipo, texto) {
        estado.hidden = !texto;
        estado.textContent = texto || "";
        estado.className = "ct-aviso" + (tipo ? " " + tipo : "");
    }

    function cargando(si) {
        boton.disabled = si;
        boton.classList.toggle("cargando", si);
        textoBoton.textContent = si ? "Enviando…" : "Enviar mensaje";
    }

    /* ---------- Envío ---------- */
    form.addEventListener("submit", function (e) {
        e.preventDefault();
        aviso("", "");

        var primeroConError = null;
        Object.keys(campos).forEach(function (n) {
            if (!validar(n) && !primeroConError) { primeroConError = campos[n]; }
        });
        if (primeroConError) {
            primeroConError.focus();
            aviso("error", "Revisa los campos marcados antes de enviar.");
            return;
        }

        cargando(true);
        var datos = new FormData(form);

        // 1) Copia en el panel de administración (si falla, no detiene el envío)
        var guardado = form.getAttribute("data-local")
            ? fetch(form.getAttribute("data-local"), { method: "POST", body: datos, headers: { "Accept": "application/json" } })
                .then(function (r) { return r.ok; }).catch(function () { return false; })
            : Promise.resolve(false);

        // 2) Correo por Formspree
        var correo = fetch(form.action, { method: "POST", body: datos, headers: { "Accept": "application/json" } })
            .then(function (r) {
                if (r.ok) { return { ok: true }; }
                return r.json().catch(function () { return {}; }).then(function (d) {
                    return { ok: false, msg: d && d.errors && d.errors[0] && d.errors[0].message };
                });
            }).catch(function () { return { ok: false }; });

        Promise.all([guardado, correo]).then(function (res) {
            // Se considera enviado si llegó por correo o quedó guardado en el panel
            if (!res[0] && !res[1].ok) { throw new Error(res[1].msg || "No pudimos enviar tu mensaje."); }
            form.reset();
            contador.textContent = "0";
            zonaForm.hidden = true;
            exito.hidden = false;
            exito.focus();
        }).catch(function (err) {
            aviso("error", (err && err.message ? err.message : "No pudimos enviar tu mensaje.") +
                " Inténtalo de nuevo o escríbenos por WhatsApp.");
        }).then(function () { cargando(false); });
    });

    var otro = document.getElementById("ct-otro");
    if (otro) {
        otro.addEventListener("click", function () {
            exito.hidden = true;
            zonaForm.hidden = false;
            aviso("", "");
            campos.nombre.focus();
        });
    }
});
