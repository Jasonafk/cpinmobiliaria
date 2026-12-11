// Cepi: asistente de CP MÁS. Conversa con /asistente/chat y recuerda la charla mientras navegas.
(function () {
    "use strict";
    var raiz = document.getElementById("cepi");
    if (!raiz) { return; }

    var $ = function (id) { return document.getElementById(id); };
    var lanzador = $("cepi-lanzador"), globo = $("cepi-globo"), panel = $("cepi-panel"), log = $("cepi-log");
    var chips = $("cepi-chips"), form = $("cepi-form"), texto = $("cepi-texto");
    var URL = raiz.getAttribute("data-url"), WA = raiz.getAttribute("data-wa");
    var CLAVE = "cepi-chat", CLAVE_SALUDO = "cepi-saludo";
    var reducir = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var estado = { abierto: false, mensajes: [] };   // mensajes: {rol:"bot"|"yo", texto, botones:[{texto,url,wa}]}
    var ocupado = false;

    var INICIALES = ["Ver proyectos", "Ver el catálogo", "Quiero vender o alquilar", "Hablar con un asesor"];

    /* ---------- Memoria de la charla ---------- */
    function guardar() {
        try { sessionStorage.setItem(CLAVE, JSON.stringify({ abierto: estado.abierto, mensajes: estado.mensajes.slice(-30) })); } catch (e) {}
    }
    function cargar() {
        try {
            var d = JSON.parse(sessionStorage.getItem(CLAVE) || "null");
            if (d && Array.isArray(d.mensajes)) { estado = { abierto: !!d.abierto, mensajes: d.mensajes }; }
        } catch (e) {}
    }

    /* ---------- Dibujo de mensajes ---------- */
    function abajo() { log.scrollTop = log.scrollHeight; }

    function pintarMensaje(m, animar) {
        var div = document.createElement("div");
        div.className = "cepi-msg " + m.rol;
        div.textContent = m.texto;
        if (!animar) { div.style.animation = "none"; }
        log.appendChild(div);
        if (m.botones && m.botones.length) {
            var fila = document.createElement("div");
            fila.className = "cepi-acciones";
            m.botones.forEach(function (b) {
                var a = document.createElement("a");
                a.className = "cepi-acc" + (b.wa ? " wa" : "");
                a.href = b.url;
                a.textContent = b.texto;
                if (/^https?:/.test(b.url)) { a.target = "_blank"; a.rel = "noopener"; }
                fila.appendChild(a);
            });
            log.appendChild(fila);
        }
    }

    function agregar(m) {
        estado.mensajes.push(m);
        pintarMensaje(m, true);
        abajo();
        guardar();
    }

    function mostrarChips(lista) {
        chips.innerHTML = "";
        (lista || []).forEach(function (t) {
            var b = document.createElement("button");
            b.type = "button";
            b.className = "cepi-chip";
            b.textContent = t;
            b.addEventListener("click", function () { enviar(t); });
            chips.appendChild(b);
        });
    }

    function escribiendo(si) {
        var previo = $("cepi-escribe");
        if (!si) { if (previo) { previo.remove(); } raiz.classList.remove("piensa"); return; }
        if (previo) { return; }
        var d = document.createElement("div");
        d.id = "cepi-escribe";
        d.className = "cepi-escribe";
        d.innerHTML = "<span></span><span></span><span></span>";
        log.appendChild(d);
        abajo();
        raiz.classList.add("piensa");
    }

    /* ---------- Saludo ---------- */
    function saludar() {
        var hora = new Date().getHours();
        var momento = hora < 12 ? "¡Buenos días!" : (hora < 19 ? "¡Buenas tardes!" : "¡Buenas noches!");
        agregar({ rol: "bot", texto: momento + " Soy Cepi, el asistente de CP MÁS 👋" });
        setTimeout(function () {
            agregar({ rol: "bot", texto: "Puedo ayudarte con casas, terrenos, proyectos, cómo vender o alquilar, y a agendar una cita con un asesor. ¿Por dónde empezamos?" });
            mostrarChips(INICIALES);
        }, reducir ? 0 : 700);
    }

    /* ---------- Abrir y cerrar ---------- */
    function abrir() {
        estado.abierto = true;
        document.body.classList.add("cepi-abierto");
        raiz.classList.add("abierto");
        raiz.classList.remove("saluda");
        panel.hidden = false;
        globo.hidden = true;
        lanzador.setAttribute("aria-expanded", "true");
        try { sessionStorage.setItem(CLAVE_SALUDO, "1"); } catch (e) {}
        if (!estado.mensajes.length) { saludar(); } else { abajo(); }
        guardar();
        setTimeout(function () { texto.focus(); }, 60);
    }
    function cerrar() {
        estado.abierto = false;
        document.body.classList.remove("cepi-abierto");
        raiz.classList.remove("abierto");
        panel.hidden = true;
        lanzador.setAttribute("aria-expanded", "false");
        guardar();
        lanzador.focus();
    }
    function reiniciar() {
        estado.mensajes = [];
        log.innerHTML = "";
        mostrarChips([]);
        guardar();
        saludar();
    }

    /* ---------- Conversación ---------- */
    function historial() {
        // Solo texto, de los últimos turnos. El saludo inicial del bot no se manda.
        return estado.mensajes.filter(function (m, i) { return !(i < 2 && m.rol === "bot"); })
            .slice(-10).map(function (m) { return { rol: m.rol === "yo" ? "user" : "assistant", texto: m.texto }; });
    }

    function enviar(t) {
        t = (t || "").trim();
        if (!t || ocupado) { return; }
        ocupado = true;
        texto.value = "";
        mostrarChips([]);
        agregar({ rol: "yo", texto: t });
        form.querySelector("button").disabled = true;
        escribiendo(true);

        var inicio = Date.now();
        fetch(URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" },
            body: JSON.stringify({ mensajes: historial() })
        }).then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (d) {
            var respuesta = d && d.respuesta ? d.respuesta : "Ahora mismo no puedo responder. Escríbenos por WhatsApp y un asesor te atiende enseguida.";
            var botones = d && d.botones ? d.botones : (d && d.respuesta ? [] : [{ texto: "Escribir por WhatsApp", url: WA, wa: true }]);
            var espera = Math.max(0, 650 - (Date.now() - inicio));   // evita respuestas "instantáneas" que se sienten bruscas
            setTimeout(function () {
                escribiendo(false);
                agregar({ rol: "bot", texto: respuesta, botones: botones });
                mostrarChips(d && d.sugerencias ? d.sugerencias : []);
                if (!reducir) { raiz.classList.remove("saluda"); void raiz.offsetWidth; }
                terminar();
            }, espera);
        }).catch(function () {
            escribiendo(false);
            agregar({ rol: "bot", texto: "No pude conectarme. Revisa tu internet o escríbenos por WhatsApp.", botones: [{ texto: "Escribir por WhatsApp", url: WA, wa: true }] });
            terminar();
        });
    }
    function terminar() {
        ocupado = false;
        form.querySelector("button").disabled = false;
        if (estado.abierto) { texto.focus(); }
    }

    /* ---------- Ojos que siguen el cursor ---------- */
    if (!reducir && window.matchMedia("(pointer: fine)").matches) {
        var pupilas = raiz.querySelectorAll(".cepi-lanzador .cepi-pupila");
        document.addEventListener("pointermove", function (e) {
            if (estado.abierto) { return; }
            var r = lanzador.getBoundingClientRect();
            var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .55);
            var d = Math.sqrt(dx * dx + dy * dy) || 1, k = Math.min(1, d / 260);
            var x = (dx / d) * 2.6 * k, y = (dy / d) * 2.6 * k;
            pupilas.forEach(function (p) { p.style.transform = "translate(" + x.toFixed(2) + "px," + y.toFixed(2) + "px)"; });
        }, { passive: true });
    }

    /* ---------- Eventos ---------- */
    lanzador.addEventListener("click", abrir);
    $("cepi-cerrar").addEventListener("click", cerrar);
    $("cepi-limpiar").addEventListener("click", reiniciar);
    $("cepi-globo-x").addEventListener("click", function () { globo.hidden = true; raiz.classList.remove("saluda"); });
    form.addEventListener("submit", function (e) { e.preventDefault(); enviar(texto.value); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && estado.abierto) { cerrar(); } });

    /* ---------- Inicio ---------- */
    cargar();
    if (estado.mensajes.length) {
        estado.mensajes.forEach(function (m) { pintarMensaje(m, false); });
        var ultimo = estado.mensajes[estado.mensajes.length - 1];
        if (ultimo.rol === "bot" && estado.mensajes.length <= 2) { mostrarChips(INICIALES); }
    }
    if (estado.abierto) {
        document.body.classList.add("cepi-abierto");
        raiz.classList.add("abierto");
        panel.hidden = false;
        lanzador.setAttribute("aria-expanded", "true");
        abajo();
    } else {
        var visto = false;
        try { visto = sessionStorage.getItem(CLAVE_SALUDO) === "1"; } catch (e) {}
        if (!visto) {
            // Un solo momento de vida: a los 2.5 s la mascota saluda con la mano y aparece el globo.
            setTimeout(function () {
                if (estado.abierto) { return; }
                globo.hidden = false;
                raiz.classList.add("saluda");
                try { sessionStorage.setItem(CLAVE_SALUDO, "1"); } catch (e) {}
                setTimeout(function () { globo.hidden = true; raiz.classList.remove("saluda"); }, 9000);
            }, 2500);
        }
    }
})();
