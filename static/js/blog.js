// Blog: búsqueda en vivo y confirmación antes de eliminar (solo administradores).
document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("form[data-confirmar]").forEach(function (f) {
        f.addEventListener("submit", function (e) {
            if (!window.confirm(f.getAttribute("data-confirmar"))) { e.preventDefault(); }
        });
    });

    var q = document.getElementById("bl-q");
    var tarjetas = document.querySelectorAll("#bl-grid .bl-card");
    var vacio = document.getElementById("bl-vacio");
    if (!q) { return; }

    function normaliza(t) { return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

    q.addEventListener("input", function () {
        var txt = normaliza(q.value.trim());
        var visibles = 0;
        tarjetas.forEach(function (c) {
            var ok = !txt || normaliza(c.getAttribute("data-texto") || "").indexOf(txt) !== -1;
            c.hidden = !ok;
            if (ok) { visibles++; }
        });
        if (vacio) { vacio.hidden = visibles !== 0; }
    });
});
