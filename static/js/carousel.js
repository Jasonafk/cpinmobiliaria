let indiceActual = 0;

function totalDiapositivas() {
    const track = document.getElementById("carousel-track");
    return track ? track.children.length : 0;
}

function actualizarCarrusel() {
    const track = document.getElementById("carousel-track");
    if (!track) return;

    track.style.transform = `translateX(-${indiceActual * 100}%)`;

    const dots = document.querySelectorAll("#carousel-dots .dot");
    dots.forEach((dot, i) => dot.classList.toggle("activo", i === indiceActual));

    const contador = document.getElementById("carousel-contador");
    if (contador) {
        contador.textContent = `${indiceActual + 1} / ${totalDiapositivas()}`;
    }
}

function moverCarrusel(direccion) {
    const total = totalDiapositivas();
    if (total === 0) return;
    indiceActual = (indiceActual + direccion + total) % total;
    actualizarCarrusel();
}

function irADiapositiva(indice) {
    indiceActual = indice;
    actualizarCarrusel();
}

document.addEventListener("keydown", (evento) => {
    if (evento.key === "ArrowLeft") moverCarrusel(-1);
    if (evento.key === "ArrowRight") moverCarrusel(1);
});

// Deslizar con el dedo en móvil
let inicioX = null;

document.addEventListener("touchstart", (evento) => {
    if (evento.target.closest(".post-carousel")) {
        inicioX = evento.touches[0].clientX;
    }
});

document.addEventListener("touchend", (evento) => {
    if (inicioX === null) return;
    const finX = evento.changedTouches[0].clientX;
    const diferencia = finX - inicioX;

    if (Math.abs(diferencia) > 50) {
        moverCarrusel(diferencia > 0 ? -1 : 1);
    }
    inicioX = null;
});

window.addEventListener("load", actualizarCarrusel);