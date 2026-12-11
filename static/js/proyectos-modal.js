let proyectosData = [];
let proyectoActualIndex = 0;
let mediaActualIndex = 0;

const EXTENSIONES_VIDEO = ["mp4", "webm", "mov", "ogg"];

function esArchivoDeVideo(nombreArchivo) {
    const ext = nombreArchivo.split(".").pop().toLowerCase();
    return EXTENSIONES_VIDEO.includes(ext);
}

function crearElementoMedia(nombreArchivo) {
    // Video de YouTube guardado como "yt:ID": se muestra con su reproductor
    if (nombreArchivo.startsWith("yt:")) {
        const marco = document.createElement("iframe");
        marco.src = "https://www.youtube-nocookie.com/embed/" + nombreArchivo.slice(3) + "?rel=0";
        marco.title = "Video de YouTube";
        marco.allow = "encrypted-media; picture-in-picture; fullscreen";
        marco.allowFullscreen = true;
        marco.className = "ig-carousel-media ig-carousel-yt";
        return marco;
    }

    const src = (window.UPLOADS_URL || "") + nombreArchivo;

    if (esArchivoDeVideo(nombreArchivo)) {
        const video = document.createElement("video");
        video.src = src;
        video.controls = true;
        video.playsInline = true;
        video.className = "ig-carousel-media";
        return video;
    }

    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.className = "ig-carousel-media";
    return img;
}

function cargarProyectosDesdeDOM() {
    const tarjetas = document.querySelectorAll(".proyecto-card");
    proyectosData = Array.from(tarjetas).map((tarjeta) => {
        let media = [];
        try {
            media = JSON.parse(tarjeta.dataset.media || "[]");
        } catch (error) {
            media = [];
        }
        return {
            id: tarjeta.dataset.id,
            titulo: tarjeta.dataset.titulo || "",
            descripcion: tarjeta.dataset.descripcion || "",
            fecha: tarjeta.dataset.fecha || "",
            urlEditar: tarjeta.dataset.urlEditar || "",
            urlEliminar: tarjeta.dataset.urlEliminar || "",
            media: media,
        };
    });
}

function abrirModalProyecto(tarjeta) {
    cargarProyectosDesdeDOM();

    const tarjetas = Array.from(document.querySelectorAll(".proyecto-card"));
    proyectoActualIndex = tarjetas.indexOf(tarjeta);
    mediaActualIndex = 0;

    mostrarProyectoActual();

    const modal = document.getElementById("ig-modal");
    modal.classList.add("abierto");
    document.body.style.overflow = "hidden";
}

function cerrarModalProyecto() {
    const modal = document.getElementById("ig-modal");

    // Pausa cualquier video que haya quedado reproduciéndose
    modal.querySelectorAll("video").forEach((video) => video.pause());
    // Detiene los videos de YouTube (se vuelven a crear al abrir otro proyecto)
    modal.querySelectorAll("iframe").forEach((marco) => marco.remove());

    modal.classList.remove("abierto");
    document.body.style.overflow = "";
}

function cambiarProyecto(direccion) {
    if (proyectosData.length === 0) return;
    proyectoActualIndex = (proyectoActualIndex + direccion + proyectosData.length) % proyectosData.length;
    mediaActualIndex = 0;
    mostrarProyectoActual();
}

function moverCarruselModal(direccion) {
    const proyecto = proyectosData[proyectoActualIndex];
    if (!proyecto || proyecto.media.length === 0) return;
    mediaActualIndex = (mediaActualIndex + direccion + proyecto.media.length) % proyecto.media.length;
    actualizarCarruselModal();
}

function irAMediaModal(indice) {
    mediaActualIndex = indice;
    actualizarCarruselModal();
}

function mostrarProyectoActual() {
    const proyecto = proyectosData[proyectoActualIndex];
    if (!proyecto) return;

    document.getElementById("ig-modal-titulo").textContent = proyecto.titulo;
    document.getElementById("ig-modal-descripcion").textContent = proyecto.descripcion || "Sin descripción.";
    document.getElementById("ig-modal-fecha").textContent = proyecto.fecha;

    const enlaceEditar = document.getElementById("ig-modal-editar");
    if (enlaceEditar) {
        enlaceEditar.href = proyecto.urlEditar || "#";
    }

    const formEliminar = document.getElementById("ig-modal-form-eliminar");
    if (formEliminar) {
        formEliminar.action = proyecto.urlEliminar;
    }

    // Reconstruye el carrusel de fotos/videos de este proyecto
    const track = document.getElementById("ig-carousel-track");
    const dotsContenedor = document.getElementById("ig-carousel-dots");
    track.innerHTML = "";
    dotsContenedor.innerHTML = "";

    proyecto.media.forEach((archivo, indice) => {
        const slide = document.createElement("div");
        slide.className = "ig-carousel-slide";
        slide.appendChild(crearElementoMedia(archivo));
        track.appendChild(slide);

        const punto = document.createElement("span");
        punto.className = "ig-dot" + (indice === 0 ? " activo" : "");
        punto.onclick = () => irAMediaModal(indice);
        dotsContenedor.appendChild(punto);
    });

    // Oculta flechas/puntos del carrusel si solo hay una foto/video
    const mostrarControlesCarrusel = proyecto.media.length > 1;
    document.querySelectorAll(".ig-carousel-btn, .ig-carousel-dots, .ig-carousel-contador").forEach((el) => {
        el.style.display = mostrarControlesCarrusel ? "" : "none";
    });

    // Oculta flechas de "otro proyecto" si solo hay un proyecto publicado
    const mostrarNavProyectos = proyectosData.length > 1;
    document.querySelectorAll(".ig-modal-nav").forEach((el) => {
        el.style.display = mostrarNavProyectos ? "" : "none";
    });

    actualizarCarruselModal();
}

function actualizarCarruselModal() {
    const track = document.getElementById("ig-carousel-track");
    if (!track) return;

    track.style.transform = `translateX(-${mediaActualIndex * 100}%)`;

    const puntos = document.querySelectorAll("#ig-carousel-dots .ig-dot");
    puntos.forEach((punto, i) => punto.classList.toggle("activo", i === mediaActualIndex));

    const contador = document.getElementById("ig-carousel-contador");
    const proyecto = proyectosData[proyectoActualIndex];
    if (contador && proyecto && proyecto.media.length > 0) {
        contador.textContent = `${mediaActualIndex + 1} / ${proyecto.media.length}`;
    }

    // Pausa cualquier video que haya quedado fuera de la diapositiva visible
    track.querySelectorAll("video").forEach((video, i) => {
        if (i !== mediaActualIndex) video.pause();
    });
}

// Cerrar haciendo click fuera de la tarjeta (en el fondo oscuro)
document.addEventListener("click", (evento) => {
    const modal = document.getElementById("ig-modal");
    if (evento.target === modal) {
        cerrarModalProyecto();
    }
});

// Atajos de teclado: Esc cierra, flechas mueven el carrusel de fotos/videos
document.addEventListener("keydown", (evento) => {
    const modal = document.getElementById("ig-modal");
    if (!modal || !modal.classList.contains("abierto")) return;

    if (evento.key === "Escape") cerrarModalProyecto();
    if (evento.key === "ArrowLeft") moverCarruselModal(-1);
    if (evento.key === "ArrowRight") moverCarruselModal(1);
});

document.addEventListener("DOMContentLoaded", cargarProyectosDesdeDOM);