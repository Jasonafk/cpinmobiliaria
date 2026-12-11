// Tarjetas del equipo: en computadora giran al pasar el cursor (solo CSS).
// En celular/tableta (sin cursor) y con teclado, giran al tocar o con Enter/Espacio.
document.addEventListener("DOMContentLoaded", function () {
    var sinCursor = window.matchMedia("(hover: none)").matches;

    document.querySelectorAll(".fc-scene").forEach(function (escena) {
        function girar() {
            var activa = escena.classList.toggle("is-flipped");
            escena.setAttribute("aria-pressed", activa ? "true" : "false");
        }

        escena.addEventListener("click", function (e) {
            if (e.target.closest("a")) { return; }      // el correo sigue funcionando
            if (sinCursor) { girar(); }
        });

        escena.addEventListener("keydown", function (e) {
            if (e.target !== escena) { return; }
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); girar(); }
        });
    });
});
