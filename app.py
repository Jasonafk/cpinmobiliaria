import os
import re

from flask import Flask, render_template, request, redirect, url_for, flash, abort, jsonify
from flask_login import (
    LoginManager, login_user, logout_user, login_required, current_user
)
from werkzeug.utils import secure_filename
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.exceptions import RequestEntityTooLarge
from dotenv import load_dotenv

from models import db, User, Proyecto, ProyectoImagen, BlogPost, Miembro, PropiedadCatalogo, PropiedadMedio, Ubicacion, Mensaje

load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_FOLDER = os.path.join(BASE_DIR, "static", "uploads")
ALLOWED_IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp"}
ALLOWED_VIDEO_EXTENSIONS = {"mp4", "webm", "mov", "ogg"}
# Proyectos acepta fotos Y videos; el resto del sitio (blog, equipo) solo fotos.
ALLOWED_MEDIA_EXTENSIONS = ALLOWED_IMAGE_EXTENSIONS | ALLOWED_VIDEO_EXTENSIONS

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ["SECRET_KEY"]
app.config["SQLALCHEMY_DATABASE_URI"] = os.environ["DATABASE_URL"]

app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
# PythonAnywhere cierra las conexiones a MySQL que llevan ~5 minutos sin usarse. Sin esto, la primera
# visita después de un rato inactivo falla con «Internal Server Error» ("MySQL server has gone away").
# pool_recycle renueva las conexiones antes de que expiren y pool_pre_ping comprueba cada una antes de usarla.
app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {"pool_recycle": 280, "pool_pre_ping": True}
app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER
# PythonAnywhere rechaza cualquier envío de más de 100 MB (límite fijo de la plataforma).
# Se deja Flask en 95 MB para poder mostrar un aviso claro en vez de una página de error.
app.config["MAX_CONTENT_LENGTH"] = 95 * 1024 * 1024

db.init_app(app)

with app.app_context():
    db.create_all()  # crea las tablas nuevas que falten (no toca las existentes)

login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = "login"
login_manager.login_message = "Debes iniciar sesión para acceder a esta página."


@login_manager.user_loader
def load_user(user_id):
    return db.session.get(User, int(user_id))


# Versión de los archivos CSS/JS. Súbela (ej. "3") cada vez que cambies un CSS o JS,
# para que los celulares descarguen la versión nueva y no una guardada en caché.
ASSET_VERSION = "25"


@app.context_processor
def inyectar_version_de_archivos():
    return {"asset_v": ASSET_VERSION}


@app.context_processor
def inyectar_mensajes_sin_leer():
    """Número de mensajes de Contacto sin leer (solo se consulta para administradores)."""
    if current_user.is_authenticated:
        try:
            return {"mensajes_sin_leer": Mensaje.query.filter_by(leido=False).count()}
        except Exception:
            db.session.rollback()
    return {"mensajes_sin_leer": 0}


@app.errorhandler(500)
def error_interno(error):
    """Página amable ante un error del servidor. No consulta la base de datos (puede ser lo que falló)."""
    try:
        db.session.rollback()   # deja la sesión limpia para la siguiente visita
    except Exception:
        pass
    html = (
        '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1.0">'
        '<title>Algo salió mal | CP MÁS Inmobiliaria</title>'
        '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f8f7;'
        'font-family:Montserrat,Segoe UI,Arial,sans-serif;color:#02315b;text-align:center;padding:24px}'
        '.c{max-width:460px}h1{font-size:2rem;margin:0 0 12px}p{color:#4a5a64;line-height:1.7;margin:0 0 26px}'
        'a{display:inline-block;background:#045b52;color:#fff;text-decoration:none;font-weight:700;'
        'padding:14px 28px;border-radius:999px;margin:4px}a.o{background:transparent;color:#02315b;'
        'box-shadow:inset 0 0 0 2px #02315b}</style></head><body><div class="c">'
        '<h1>Algo salió mal</h1>'
        '<p>Tuvimos un problema momentáneo. Inténtalo de nuevo en unos segundos; si sigue pasando, escríbenos por WhatsApp.</p>'
        '<a href="javascript:location.reload()">Reintentar</a>'
        '<a class="o" href="/">Ir al inicio</a></div></body></html>'
    )
    return html, 500


@app.errorhandler(RequestEntityTooLarge)
def archivo_demasiado_pesado(error):
    flash(
        "Los archivos son demasiado pesados. El máximo por envío es de 90 MB en total: "
        "comprime el video (MP4) o súbelo en otro proyecto e inténtalo de nuevo.",
        "error",
    )
    return redirect(request.referrer or url_for("proyectos"))


def volver_a(destino):
    """Tras eliminar desde el panel (/admin) se regresa al panel; si no, a la página pública."""
    ruta = request.form.get("volver", "")
    if ruta.startswith("/admin"):
        return redirect(ruta)
    return redirect(destino)


# Opciones del formulario de Ubicaciones
TIPOS_UBICACION = ["Proyecto", "Oficina", "Terreno", "Propiedad", "Otro"]
ENLACES_UBICACION = {"/proyectos": "Ver proyectos", "/catalogo": "Ver catálogo", "/contacto": "Agendar cita"}
# Límites aproximados de El Salvador (evita pines puestos fuera del país por error)
LAT_MIN, LAT_MAX, LNG_MIN, LNG_MAX = 12.9, 14.6, -90.2, -87.5


def allowed_file(filename, extensiones=ALLOWED_IMAGE_EXTENSIONS):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in extensiones


def es_youtube(nombre):
    """Los videos de YouTube se guardan como «yt:ID» en las mismas columnas que los archivos."""
    return bool(nombre) and nombre.startswith("yt:")


def youtube_id(nombre):
    return nombre[3:] if es_youtube(nombre) else ""


def es_video(filename):
    if es_youtube(filename):
        return True
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_VIDEO_EXTENSIONS


_PATRON_YOUTUBE = re.compile(
    r"^(?:https?://)?(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:[^#\s]*&)?v=|shorts/|embed/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$"
)


def extraer_youtube(texto):
    """Devuelve el ID de 11 caracteres de un enlace de YouTube, o None si no es válido."""
    m = _PATRON_YOUTUBE.match((texto or "").strip())
    return m.group(1) if m else None


def leer_youtube_del_formulario():
    """Lee el campo «youtube» (uno por línea). Devuelve (lista de 'yt:ID', error)."""
    nombres = []
    for linea in request.form.get("youtube", "").splitlines():
        linea = linea.strip()
        if not linea:
            continue
        vid = extraer_youtube(linea)
        if not vid:
            return [], f"Enlace de YouTube no válido: {linea[:80]}"
        if "yt:" + vid not in nombres:
            nombres.append("yt:" + vid)
    return nombres, None

def guardar_imagen(archivo):
    """Guarda un archivo de imagen en static/uploads evitando sobrescribir nombres. Devuelve el nombre final."""
    filename = secure_filename(archivo.filename)
    base, ext = os.path.splitext(filename)
    contador = 1
    ruta_destino = os.path.join(app.config["UPLOAD_FOLDER"], filename)

    while os.path.exists(ruta_destino):
        filename = f"{base}_{contador}{ext}"
        ruta_destino = os.path.join(app.config["UPLOAD_FOLDER"], filename)
        contador += 1

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    archivo.save(ruta_destino)
    return filename


def borrar_archivo_subido(nombre):
    """Borra un archivo de static/uploads si existe."""
    if not nombre or es_youtube(nombre):
        return
    ruta = os.path.join(app.config["UPLOAD_FOLDER"], nombre)
    if os.path.exists(ruta):
        os.remove(ruta)


app.jinja_env.globals["es_video"] = es_video
app.jinja_env.globals["es_youtube"] = es_youtube
app.jinja_env.globals["youtube_id"] = youtube_id


# ---------------------------------------------------------------------------
# RUTAS PÚBLICAS (visibles para todos, no requieren inicio de sesión)
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/proyectos")
def proyectos():
    lista_proyectos = Proyecto.query.order_by(Proyecto.fecha_publicacion.desc()).all()
    return render_template("proyectos.html", proyectos=lista_proyectos)


@app.route("/proyectos/<int:proyecto_id>")
def proyecto_detalle(proyecto_id):
    proyecto = db.session.get(Proyecto, proyecto_id)
    if proyecto is None:
        abort(404)
    return render_template("proyecto_detalle.html", proyecto=proyecto)


@app.route("/blog")
def blog():
    posts = BlogPost.query.order_by(BlogPost.fecha_publicacion.desc()).all()
    return render_template("blog.html", posts=posts)


@app.route("/contacto/guardar", methods=["POST"])
def guardar_mensaje():
    """Guarda en la base de datos el mensaje del formulario de Contacto (el correo lo envía Formspree)."""
    if request.form.get("_gotcha"):          # campo trampa para bots: se ignora en silencio
        return jsonify(ok=True)
    nombre = request.form.get("nombre", "").strip()[:150]
    email = request.form.get("email", "").strip()[:150]
    telefono = request.form.get("numero", "").strip()[:40]
    interes = request.form.get("interes", "").strip()[:120]
    texto = request.form.get("mensaje", "").strip()[:2000]
    if not nombre or "@" not in email or not texto:
        return jsonify(ok=False, error="Datos incompletos."), 400
    db.session.add(Mensaje(nombre=nombre, email=email, telefono=telefono or None,
                           interes=interes or None, mensaje=texto))
    db.session.commit()
    return jsonify(ok=True)


@app.route("/blog/<int:post_id>")
def blog_post(post_id):
    post = db.session.get(BlogPost, post_id)
    if post is None:
        abort(404)
    relacionados = (
        BlogPost.query.filter(BlogPost.id != post.id)
        .order_by(BlogPost.fecha_publicacion.desc())
        .limit(3)
        .all()
    )
    return render_template("blog_post.html", post=post, relacionados=relacionados)


@app.route("/contacto")
def contacto():
    return render_template("contacto.html")


@app.route("/calculadora")
def calculadora():
    return render_template("calculadora.html")


@app.route("/historia")
def historia():
    return render_template("nosotros/historia.html")


@app.route("/mision")
def mision():
    return render_template("nosotros/mision.html")


@app.route("/vision")
def vision():
    return render_template("nosotros/vision.html")


@app.route("/valores")
def valores():
    return render_template("nosotros/valores.html")


@app.route("/equipo")
def equipo():
    miembros = Miembro.query.order_by(Miembro.orden.asc(), Miembro.fecha_creacion.asc()).all()
    return render_template("nosotros/equipo.html", miembros=miembros)


@app.route("/ubicaciones")
def ubicaciones():
    es_admin = current_user.is_authenticated
    lugares = []
    for u in Ubicacion.query.order_by(Ubicacion.fecha_creacion).all():
        lugar = {
            "id": u.id,
            "nombre": u.nombre,
            "tipo": u.tipo,
            "descripcion": u.descripcion or "",
            "lat": u.lat,
            "lng": u.lng,
            "foto": url_for("static", filename="uploads/" + u.imagen) if u.imagen else "",
            "enlace": u.enlace or "",
            "enlace_texto": ENLACES_UBICACION.get(u.enlace or "", ""),
        }
        if es_admin:
            lugar["editar_url"] = url_for("admin_ubicacion_editar", ubicacion_id=u.id)
            lugar["eliminar_url"] = url_for("admin_ubicacion_eliminar", ubicacion_id=u.id)
        lugares.append(lugar)
    return render_template(
        "ubicaciones.html",
        lugares=lugares,
        tipos=TIPOS_UBICACION,
        enlaces=ENLACES_UBICACION,
    )


@app.route("/servicios/vender")
def servicio_vender():
    return render_template("servicios/vender.html")


@app.route("/servicios/comprar")
def servicio_comprar():
    return render_template("servicios/comprar.html")


@app.route("/servicios/limpieza")
def servicio_limpieza():
    return render_template("servicios/limpieza.html")


@app.route("/catalogo")
def catalogo():
    propiedades = PropiedadCatalogo.query.order_by(PropiedadCatalogo.fecha_publicacion.desc()).all()
    return render_template("catalogo.html", propiedades=propiedades)


# ---------------------------------------------------------------------------
# LOGIN / LOGOUT
# ---------------------------------------------------------------------------

@app.route("/login", methods=["GET", "POST"])
def login():
    if current_user.is_authenticated:
        return redirect(url_for("admin_dashboard"))

    if request.method == "POST":
        username = request.form.get("username", "").strip()
        password = request.form.get("password", "")

        user = User.query.filter_by(username=username).first()

        if user and user.is_admin and check_password_hash(user.password_hash, password):
            login_user(user)
            next_page = request.args.get("next")
            return redirect(next_page or url_for("admin_dashboard"))

        flash("Usuario o contraseña incorrectos.", "error")

    return render_template("login.html")


@app.route("/logout")
@login_required
def logout():
    logout_user()
    return redirect(url_for("index"))


# ---------------------------------------------------------------------------
# ADMIN: panel principal
# ---------------------------------------------------------------------------

@app.route("/admin")
@login_required
def admin_dashboard():
    return render_template(
        "admin/dashboard.html",
        n_mensajes=Mensaje.query.count(),
        mensajes=Mensaje.query.order_by(Mensaje.fecha.desc()).limit(5).all(),
        n_proyectos=Proyecto.query.count(),
        n_catalogo=PropiedadCatalogo.query.count(),
        n_blog=BlogPost.query.count(),
        n_equipo=Miembro.query.count(),
        proyectos=Proyecto.query.order_by(Proyecto.fecha_publicacion.desc()).limit(6).all(),
        propiedades=PropiedadCatalogo.query.order_by(PropiedadCatalogo.fecha_publicacion.desc()).limit(6).all(),
        posts=BlogPost.query.order_by(BlogPost.fecha_publicacion.desc()).limit(6).all(),
        miembros=Miembro.query.order_by(Miembro.orden, Miembro.id).limit(8).all(),
    )


# ---------------------------------------------------------------------------
# ADMIN: gestión de Proyectos (subir / eliminar imágenes)
# La gestión ocurre directamente en la página pública /proyectos: si el
# usuario tiene sesión de administrador, ve botones extra de "Agregar" y
# "Eliminar". Estas rutas solo procesan las acciones.
# ---------------------------------------------------------------------------

@app.route("/admin/proyectos/nuevo", methods=["GET", "POST"])
@login_required
def admin_proyecto_nuevo():
    if request.method == "POST":
        titulo = request.form.get("titulo", "").strip()
        descripcion = request.form.get("descripcion", "").strip()
        archivos = request.files.getlist("imagenes")
        archivos_validos = [a for a in archivos if a and a.filename != ""]

        enlaces_yt, error_yt = leer_youtube_del_formulario()
        if error_yt:
            flash(error_yt, "error")
            return redirect(url_for("admin_proyecto_nuevo"))

        if not titulo or not (archivos_validos or enlaces_yt):
            flash("El título y al menos una foto, video o enlace de YouTube son obligatorios.", "error")
            return redirect(url_for("admin_proyecto_nuevo"))

        for archivo in archivos_validos:
            if not allowed_file(archivo.filename, ALLOWED_MEDIA_EXTENSIONS):
                flash(f"Formato no permitido: {archivo.filename}", "error")
                return redirect(url_for("admin_proyecto_nuevo"))

        nuevo_proyecto = Proyecto(titulo=titulo, descripcion=descripcion)
        db.session.add(nuevo_proyecto)
        db.session.flush()  # asigna el id antes del commit, para poder usarlo abajo

        nombres = [guardar_imagen(a) for a in archivos_validos] + enlaces_yt
        for orden, nombre in enumerate(nombres):
            db.session.add(
                ProyectoImagen(proyecto_id=nuevo_proyecto.id, imagen=nombre, orden=orden)
            )

        db.session.commit()

        flash("Proyecto publicado correctamente.", "success")
        return redirect(url_for("proyectos"))

    return render_template("admin/proyecto_form.html", proyecto=None)


@app.route("/admin/proyectos/editar/<int:proyecto_id>", methods=["GET", "POST"])
@login_required
def admin_proyecto_editar(proyecto_id):
    proyecto = db.session.get(Proyecto, proyecto_id)
    if proyecto is None:
        abort(404)

    if request.method == "POST":
        titulo = request.form.get("titulo", "").strip()
        descripcion = request.form.get("descripcion", "").strip()
        nuevos = [a for a in request.files.getlist("imagenes") if a and a.filename != ""]
        quitar = set(request.form.getlist("quitar"))
        portada_id = request.form.get("portada", "")

        enlaces_yt, error_yt = leer_youtube_del_formulario()
        if error_yt:
            flash(error_yt, "error")
            return redirect(url_for("admin_proyecto_editar", proyecto_id=proyecto.id))

        # Primero se valida todo; si algo falla, no se cambia nada.
        if not titulo:
            flash("El título es obligatorio.", "error")
            return redirect(url_for("admin_proyecto_editar", proyecto_id=proyecto.id))

        for archivo in nuevos:
            if not allowed_file(archivo.filename, ALLOWED_MEDIA_EXTENSIONS):
                flash(f"Formato no permitido: {archivo.filename}", "error")
                return redirect(url_for("admin_proyecto_editar", proyecto_id=proyecto.id))

        quedan = [i for i in proyecto.imagenes if str(i.id) not in quitar]
        if not (quedan or nuevos or enlaces_yt):
            flash("El proyecto debe tener al menos una foto, video o enlace de YouTube.", "error")
            return redirect(url_for("admin_proyecto_editar", proyecto_id=proyecto.id))

        proyecto.titulo = titulo
        proyecto.descripcion = descripcion

        for img in list(proyecto.imagenes):
            if str(img.id) in quitar:
                borrar_archivo_subido(img.imagen)
                db.session.delete(img)

        # La portada elegida pasa al principio; el resto conserva su orden.
        elegida = next((i for i in quedan if str(i.id) == portada_id), None)
        if elegida:
            quedan = [elegida] + [i for i in quedan if i is not elegida]
        for orden, img in enumerate(quedan):
            img.orden = orden

        nombres_nuevos = [guardar_imagen(a) for a in nuevos] + enlaces_yt
        for i, nombre in enumerate(nombres_nuevos):
            db.session.add(ProyectoImagen(
                proyecto_id=proyecto.id, imagen=nombre, orden=len(quedan) + i
            ))

        db.session.commit()
        flash("Proyecto actualizado.", "success")
        return redirect(url_for("proyectos"))

    return render_template("admin/proyecto_form.html", proyecto=proyecto)


@app.route("/admin/proyectos/eliminar/<int:proyecto_id>", methods=["POST"])
@login_required
def admin_proyecto_eliminar(proyecto_id):
    proyecto = db.session.get(Proyecto, proyecto_id)
    if proyecto is None:
        abort(404)

    for img in proyecto.imagenes:
        borrar_archivo_subido(img.imagen)  # ignora los enlaces de YouTube

    db.session.delete(proyecto)  # borra también sus ProyectoImagen (cascade)
    db.session.commit()

    flash("Proyecto eliminado.", "success")
    return volver_a(url_for("proyectos"))


# ---------------------------------------------------------------------------
# ADMIN: gestión del Blog (crear / editar / eliminar publicaciones)
# Igual que Proyectos: la gestión ocurre en la página pública /blog.
# ---------------------------------------------------------------------------

@app.route("/admin/blog/nuevo", methods=["GET", "POST"])
@login_required
def admin_blog_nuevo():
    if request.method == "POST":
        titulo = request.form.get("titulo", "").strip()
        contenido = request.form.get("contenido", "").strip()
        archivo = request.files.get("imagen")

        if not titulo or not contenido:
            flash("El título y el contenido son obligatorios.", "error")
            return redirect(url_for("admin_blog_nuevo"))

        filename = None
        if archivo and archivo.filename != "":
            if not allowed_file(archivo.filename):
                flash("Formato de imagen no permitido.", "error")
                return redirect(url_for("admin_blog_nuevo"))
            filename = guardar_imagen(archivo)

        nuevo_post = BlogPost(
            titulo=titulo,
            contenido=contenido,
            imagen=filename,
            autor=current_user.username,
        )
        db.session.add(nuevo_post)
        db.session.commit()

        flash("Artículo publicado correctamente.", "success")
        return redirect(url_for("blog"))

    return render_template("admin/blog_form.html", post=None)


@app.route("/admin/blog/editar/<int:post_id>", methods=["GET", "POST"])
@login_required
def admin_blog_editar(post_id):
    post = db.session.get(BlogPost, post_id)
    if post is None:
        abort(404)

    if request.method == "POST":
        post.titulo = request.form.get("titulo", "").strip()
        post.contenido = request.form.get("contenido", "").strip()

        archivo = request.files.get("imagen")
        if archivo and archivo.filename != "":
            if not allowed_file(archivo.filename):
                flash("Formato de imagen no permitido.", "error")
                return redirect(url_for("admin_blog_editar", post_id=post.id))
            post.imagen = guardar_imagen(archivo)

        db.session.commit()
        flash("Artículo actualizado.", "success")
        return redirect(url_for("blog"))

    return render_template("admin/blog_form.html", post=post)


@app.route("/admin/blog/eliminar/<int:post_id>", methods=["POST"])
@login_required
def admin_blog_eliminar(post_id):
    post = db.session.get(BlogPost, post_id)
    if post is None:
        abort(404)

    db.session.delete(post)
    db.session.commit()

    flash("Artículo eliminado.", "success")
    return volver_a(url_for("blog"))


# ---------------------------------------------------------------------------
# ADMIN: CRUD del Equipo (agregar / editar / eliminar miembros)
# La gestión ocurre en la página pública /equipo, igual que Proyectos y Blog.
# ---------------------------------------------------------------------------

@app.route("/admin/equipo/nuevo", methods=["GET", "POST"])
@login_required
def admin_equipo_nuevo():
    if request.method == "POST":
        nombre = request.form.get("nombre", "").strip()
        rol = request.form.get("rol", "").strip()
        descripcion = request.form.get("descripcion", "").strip()
        correo = request.form.get("correo", "").strip()
        archivo = request.files.get("foto")

        if not nombre or not rol or not archivo or archivo.filename == "":
            flash("El nombre, el rol y la foto son obligatorios.", "error")
            return redirect(url_for("admin_equipo_nuevo"))

        if not allowed_file(archivo.filename):
            flash("Formato de imagen no permitido (usa png, jpg, jpeg, gif o webp).", "error")
            return redirect(url_for("admin_equipo_nuevo"))

        filename = guardar_imagen(archivo)

        nuevo_miembro = Miembro(
            nombre=nombre,
            rol=rol,
            descripcion=descripcion,
            correo=correo or None,
            foto=filename,
        )
        db.session.add(nuevo_miembro)
        db.session.commit()

        flash("Miembro del equipo agregado.", "success")
        return redirect(url_for("equipo"))

    return render_template("admin/equipo_form.html", miembro=None)


@app.route("/admin/equipo/editar/<int:miembro_id>", methods=["GET", "POST"])
@login_required
def admin_equipo_editar(miembro_id):
    miembro = db.session.get(Miembro, miembro_id)
    if miembro is None:
        abort(404)

    if request.method == "POST":
        miembro.nombre = request.form.get("nombre", "").strip()
        miembro.rol = request.form.get("rol", "").strip()
        miembro.descripcion = request.form.get("descripcion", "").strip()
        miembro.correo = request.form.get("correo", "").strip() or None

        archivo = request.files.get("foto")
        if archivo and archivo.filename != "":
            if not allowed_file(archivo.filename):
                flash("Formato de imagen no permitido.", "error")
                return redirect(url_for("admin_equipo_editar", miembro_id=miembro.id))
            miembro.foto = guardar_imagen(archivo)

        db.session.commit()
        flash("Miembro actualizado.", "success")
        return redirect(url_for("equipo"))

    return render_template("admin/equipo_form.html", miembro=miembro)


@app.route("/admin/equipo/eliminar/<int:miembro_id>", methods=["POST"])
@login_required
def admin_equipo_eliminar(miembro_id):
    miembro = db.session.get(Miembro, miembro_id)
    if miembro is None:
        abort(404)

    ruta_foto = os.path.join(app.config["UPLOAD_FOLDER"], miembro.foto)
    if os.path.exists(ruta_foto):
        os.remove(ruta_foto)

    db.session.delete(miembro)
    db.session.commit()

    flash("Miembro eliminado.", "success")
    return volver_a(url_for("equipo"))


# ---------------------------------------------------------------------------
# ADMIN: CRUD del Catálogo de Propiedades (agregar / editar / eliminar)
# La gestión ocurre en la página pública /catalogo, igual que las demás.
# ---------------------------------------------------------------------------

@app.route("/admin/catalogo/nuevo", methods=["GET", "POST"])
@login_required
def admin_catalogo_nuevo():
    if request.method == "POST":
        titulo = request.form.get("titulo", "").strip()
        descripcion = request.form.get("descripcion", "").strip()
        precio = request.form.get("precio", "").strip()
        archivos = [a for a in request.files.getlist("medios") if a and a.filename != ""]

        enlaces_yt, error_yt = leer_youtube_del_formulario()
        if error_yt:
            flash(error_yt, "error")
            return redirect(url_for("admin_catalogo_nuevo"))

        if not titulo or not (archivos or enlaces_yt):
            flash("El título y al menos una foto, video o enlace de YouTube son obligatorios.", "error")
            return redirect(url_for("admin_catalogo_nuevo"))

        for archivo in archivos:
            if not allowed_file(archivo.filename, ALLOWED_MEDIA_EXTENSIONS):
                flash(f"Formato no permitido: {archivo.filename}", "error")
                return redirect(url_for("admin_catalogo_nuevo"))

        nombres = [guardar_imagen(a) for a in archivos] + enlaces_yt

        nueva_propiedad = PropiedadCatalogo(
            titulo=titulo,
            descripcion=descripcion,
            precio=precio or None,
            imagen=nombres[0],  # el primero que elijas es la portada
        )
        db.session.add(nueva_propiedad)
        db.session.flush()

        for orden, nombre in enumerate(nombres[1:], start=1):
            db.session.add(PropiedadMedio(propiedad_id=nueva_propiedad.id, archivo=nombre, orden=orden))

        db.session.commit()

        flash("Propiedad agregada al catálogo.", "success")
        return redirect(url_for("catalogo"))

    return render_template("admin/catalogo_form.html", propiedad=None)


@app.route("/admin/catalogo/editar/<int:propiedad_id>", methods=["GET", "POST"])
@login_required
def admin_catalogo_editar(propiedad_id):
    propiedad = db.session.get(PropiedadCatalogo, propiedad_id)
    if propiedad is None:
        abort(404)

    if request.method == "POST":
        portada = request.files.get("portada")
        portada_valida = portada if (portada and portada.filename != "") else None
        nuevos = [a for a in request.files.getlist("medios") if a and a.filename != ""]

        enlaces_yt, error_yt = leer_youtube_del_formulario()
        if error_yt:
            flash(error_yt, "error")
            return redirect(url_for("admin_catalogo_editar", propiedad_id=propiedad.id))

        # Primero se valida todo; si algo falla, no se cambia nada.
        for archivo in ([portada_valida] if portada_valida else []) + nuevos:
            if not allowed_file(archivo.filename, ALLOWED_MEDIA_EXTENSIONS):
                flash(f"Formato no permitido: {archivo.filename}", "error")
                return redirect(url_for("admin_catalogo_editar", propiedad_id=propiedad.id))

        propiedad.titulo = request.form.get("titulo", "").strip()
        propiedad.descripcion = request.form.get("descripcion", "").strip()
        propiedad.precio = request.form.get("precio", "").strip() or None

        if portada_valida:
            anterior = propiedad.imagen
            propiedad.imagen = guardar_imagen(portada_valida)
            borrar_archivo_subido(anterior)

        quitar = set(request.form.getlist("quitar"))
        for medio in list(propiedad.medios):
            if str(medio.id) in quitar:
                borrar_archivo_subido(medio.archivo)
                db.session.delete(medio)

        siguiente = max([m.orden for m in propiedad.medios if str(m.id) not in quitar] + [0]) + 1
        nombres_nuevos = [guardar_imagen(a) for a in nuevos] + enlaces_yt
        for i, nombre in enumerate(nombres_nuevos):
            db.session.add(PropiedadMedio(
                propiedad_id=propiedad.id, archivo=nombre, orden=siguiente + i
            ))

        db.session.commit()
        flash("Propiedad actualizada.", "success")
        return redirect(url_for("catalogo"))

    return render_template("admin/catalogo_form.html", propiedad=propiedad)


@app.route("/admin/catalogo/eliminar/<int:propiedad_id>", methods=["POST"])
@login_required
def admin_catalogo_eliminar(propiedad_id):
    propiedad = db.session.get(PropiedadCatalogo, propiedad_id)
    if propiedad is None:
        abort(404)

    borrar_archivo_subido(propiedad.imagen)
    for medio in propiedad.medios:
        borrar_archivo_subido(medio.archivo)

    db.session.delete(propiedad)
    db.session.commit()

    flash("Propiedad eliminada del catálogo.", "success")
    return volver_a(url_for("catalogo"))



# ---------------------------------------------------------------------------
# ADMIN: Ubicaciones (marcadores del mapa)
# Se administran sobre el mismo mapa de /ubicaciones: clic en el mapa para
# colocar el pin y un formulario lateral para los datos.
# ---------------------------------------------------------------------------

def _leer_ubicacion_del_formulario():
    """Devuelve (datos, error). `datos` es un dict listo para guardar."""
    nombre = request.form.get("nombre", "").strip()
    tipo = request.form.get("tipo", "").strip()
    descripcion = request.form.get("descripcion", "").strip()
    enlace = request.form.get("enlace", "").strip()
    try:
        lat = float(request.form.get("lat", ""))
        lng = float(request.form.get("lng", ""))
    except ValueError:
        return None, "Haz clic en el mapa para colocar el marcador."

    if not nombre:
        return None, "El nombre es obligatorio."
    if not (LAT_MIN <= lat <= LAT_MAX and LNG_MIN <= lng <= LNG_MAX):
        return None, "El marcador debe estar dentro de El Salvador."
    if tipo not in TIPOS_UBICACION:
        tipo = "Otro"
    if enlace not in ENLACES_UBICACION:
        enlace = ""

    archivo = request.files.get("imagen")
    nombre_imagen = None
    if archivo and archivo.filename != "":
        if not allowed_file(archivo.filename):
            return None, "Formato de imagen no permitido."
        nombre_imagen = guardar_imagen(archivo)

    return {
        "nombre": nombre[:150], "tipo": tipo, "descripcion": descripcion,
        "lat": lat, "lng": lng, "enlace": enlace or None, "imagen": nombre_imagen,
    }, None


@app.route("/admin/ubicaciones/nueva", methods=["POST"])
@login_required
def admin_ubicacion_nueva():
    datos, error = _leer_ubicacion_del_formulario()
    if error:
        flash(error, "error")
        return redirect(url_for("ubicaciones"))
    db.session.add(Ubicacion(**datos))
    db.session.commit()
    flash("Ubicación agregada al mapa.", "success")
    return redirect(url_for("ubicaciones"))


@app.route("/admin/ubicaciones/editar/<int:ubicacion_id>", methods=["POST"])
@login_required
def admin_ubicacion_editar(ubicacion_id):
    u = db.session.get(Ubicacion, ubicacion_id)
    if u is None:
        abort(404)
    datos, error = _leer_ubicacion_del_formulario()
    if error:
        flash(error, "error")
        return redirect(url_for("ubicaciones"))
    nueva_imagen = datos.pop("imagen")
    for campo, valor in datos.items():
        setattr(u, campo, valor)
    if nueva_imagen:
        u.imagen = nueva_imagen
    db.session.commit()
    flash("Ubicación actualizada.", "success")
    return redirect(url_for("ubicaciones"))


@app.route("/admin/ubicaciones/eliminar/<int:ubicacion_id>", methods=["POST"])
@login_required
def admin_ubicacion_eliminar(ubicacion_id):
    u = db.session.get(Ubicacion, ubicacion_id)
    if u is None:
        abort(404)
    db.session.delete(u)
    db.session.commit()
    flash("Ubicación eliminada.", "success")
    return redirect(url_for("ubicaciones"))


# ---------------------------------------------------------------------------
# ADMIN: Mensajes del formulario de Contacto
# ---------------------------------------------------------------------------

@app.route("/admin/mensajes")
@login_required
def admin_mensajes():
    filtro = request.args.get("f", "todos")
    consulta = Mensaje.query
    if filtro == "sin_leer":
        consulta = consulta.filter_by(leido=False)
    return render_template(
        "admin/mensajes.html",
        mensajes=consulta.order_by(Mensaje.fecha.desc()).all(),
        total=Mensaje.query.count(),
        filtro=filtro,
    )


@app.route("/admin/mensajes/<int:mensaje_id>/leido", methods=["POST"])
@login_required
def admin_mensaje_leido(mensaje_id):
    msg = db.session.get(Mensaje, mensaje_id)
    if msg is None:
        abort(404)
    msg.leido = request.form.get("valor", "1") == "1"
    db.session.commit()
    if request.headers.get("X-Requested-With") == "fetch":
        return jsonify(ok=True, sin_leer=Mensaje.query.filter_by(leido=False).count())
    return volver_a(url_for("admin_mensajes"))


@app.route("/admin/mensajes/<int:mensaje_id>/eliminar", methods=["POST"])
@login_required
def admin_mensaje_eliminar(mensaje_id):
    msg = db.session.get(Mensaje, mensaje_id)
    if msg is None:
        abort(404)
    db.session.delete(msg)
    db.session.commit()
    flash("Mensaje eliminado.", "success")
    return volver_a(url_for("admin_mensajes"))


if __name__ == "__main__":
    with app.app_context():
        db.create_all()
    app.run(debug=True)
