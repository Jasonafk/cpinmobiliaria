// Menú superior: celular y tabletas.
// Antes este archivo estaba vacío, por eso el botón de menú (☰) no hacía nada en el celular.
document.addEventListener("DOMContentLoaded", function () {
    var botonMenu = document.getElementById("btn-menu");
    var menu = document.querySelector("header .opciones");

    function esMovil() {
        return window.matchMedia("(max-width: 768px)").matches;
    }

    function cerrarSubmenus() {
        document.querySelectorAll("header .dropdown.open").forEach(function (item) {
            item.classList.remove("open");
        });
    }

    // Botón ☰ : abre y cierra el menú
    if (botonMenu && menu) {
        botonMenu.addEventListener("click", function () {
            var abierto = menu.classList.toggle("active");
            botonMenu.setAttribute("name", abierto ? "close" : "menu");
            if (!abierto) { cerrarSubmenus(); }
        });
    }

    // Servicios / Conócenos / Proyectos: en el celular no existe el "hover",
    // así que cada submenú se abre y se cierra con un toque.
    document.querySelectorAll("header .dropdown > a").forEach(function (enlace) {
        enlace.addEventListener("click", function (evento) {
            if (!esMovil()) { return; }
            evento.preventDefault();
            var item = enlace.parentElement;
            var yaAbierto = item.classList.contains("open");
            cerrarSubmenus();
            if (!yaAbierto) { item.classList.add("open"); }
        });
    });

    // Un toque fuera del menú lo cierra
    document.addEventListener("click", function (evento) {
        if (!esMovil() || !menu || !menu.classList.contains("active")) { return; }
        if (menu.contains(evento.target) || (botonMenu && botonMenu.contains(evento.target))) { return; }
        menu.classList.remove("active");
        if (botonMenu) { botonMenu.setAttribute("name", "menu"); }
        cerrarSubmenus();
    });

    // Si se gira el celular o se agranda la ventana, se limpia el estado del menú móvil
    window.addEventListener("resize", function () {
        if (!esMovil()) {
            if (menu) { menu.classList.remove("active"); }
            if (botonMenu) { botonMenu.setAttribute("name", "menu"); }
            cerrarSubmenus();
        }
    });
});
