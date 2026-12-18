from datetime import datetime

from flask_sqlalchemy import SQLAlchemy
from flask_login import UserMixin

db = SQLAlchemy()


class User(UserMixin, db.Model):
    """Usuarios administradores que pueden iniciar sesión y editar el sitio."""
    __tablename__ = "usuarios"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    is_admin = db.Column(db.Boolean, default=True, nullable=False)

    # ----- Seguridad del inicio de sesión -----
    email = db.Column(db.String(150), nullable=True)                 # adonde llega el código de verificación
    intentos_fallidos = db.Column(db.Integer, default=0, nullable=False)
    bloqueado_hasta = db.Column(db.DateTime, nullable=True)          # bloqueo temporal tras muchos fallos
    codigo_hash = db.Column(db.String(255), nullable=True)           # el código se guarda con hash, nunca en claro
    codigo_expira = db.Column(db.DateTime, nullable=True)
    codigo_intentos = db.Column(db.Integer, default=0, nullable=False)


class IntentoLogin(db.Model):
    """Registro de cada intento de entrar (contraseña o código). Sirve para bloquear por IP
    a quien prueba muchos usuarios o contraseñas, y para revisar ataques."""
    __tablename__ = "intentos_login"

    id = db.Column(db.Integer, primary_key=True)
    ip = db.Column(db.String(64), nullable=False, index=True)
    usuario = db.Column(db.String(80), nullable=True)
    etapa = db.Column(db.String(12), nullable=False, default="clave")   # "clave" o "codigo"
    exito = db.Column(db.Boolean, default=False, nullable=False)
    fecha = db.Column(db.DateTime, default=datetime.utcnow, nullable=False, index=True)


class Proyecto(db.Model):
    """Cada proyecto publicado en la sección Proyectos. Puede tener varias
    fotos asociadas (ver ProyectoImagen) para mostrarse como un carrusel."""
    __tablename__ = "proyectos"

    id = db.Column(db.Integer, primary_key=True)
    titulo = db.Column(db.String(150), nullable=False)
    descripcion = db.Column(db.Text, nullable=True)
    fecha_publicacion = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    # ----- Ficha del proyecto (todo opcional; lo vacío no se muestra) -----
    avance = db.Column(db.Integer, nullable=True)                # 0–100 %; vacío = no mostrar
    estado = db.Column(db.String(40), nullable=True)             # "En desarrollo", "Próximamente"...
    ubicacion = db.Column(db.String(150), nullable=True)         # "Nejapa · San Salvador"
    eslogan = db.Column(db.String(150), nullable=True)           # título grande del encabezado
    logo = db.Column(db.String(255), nullable=True)              # logo del proyecto (static/uploads)
    color = db.Column(db.String(20), nullable=True)              # color del encabezado (ver COLORES_PROYECTO)
    detalle = db.Column(db.Text, nullable=True)                  # texto largo de «El proyecto»
    amenidades = db.Column(db.Text, nullable=True)               # una por línea
    precio_desde = db.Column(db.String(60), nullable=True)
    prima = db.Column(db.String(60), nullable=True)
    cuota = db.Column(db.String(60), nullable=True)
    financiamiento = db.Column(db.String(60), nullable=True)
    entorno_titulo = db.Column(db.String(150), nullable=True)
    entorno_texto = db.Column(db.Text, nullable=True)

    @property
    def lista_amenidades(self):
        return [a.strip(" •-\t") for a in (self.amenidades or "").splitlines() if a.strip(" •-\t")]

    @property
    def portada(self):
        """Primera foto (no video ni YouTube) del proyecto, o None."""
        for i in self.imagenes:
            nombre = i.imagen or ""
            ext = nombre.rsplit(".", 1)[-1].lower() if "." in nombre else ""
            if not nombre.startswith("yt:") and ext not in {"mp4", "webm", "mov", "ogg"}:
                return nombre
        return None

    @property
    def primer_youtube(self):
        """ID del primer video de YouTube del proyecto, o None."""
        for i in self.imagenes:
            if (i.imagen or "").startswith("yt:"):
                return i.imagen[3:]
        return None

    @property
    def tiene_datos_de_compra(self):
        return any([self.precio_desde, self.prima, self.cuota, self.financiamiento])

    imagenes = db.relationship(
        "ProyectoImagen",
        backref="proyecto",
        order_by="ProyectoImagen.orden",
        cascade="all, delete-orphan",
    )


class ProyectoImagen(db.Model):
    """Cada foto individual de un proyecto (una fila por foto del carrusel)."""
    __tablename__ = "proyecto_imagenes"

    id = db.Column(db.Integer, primary_key=True)
    proyecto_id = db.Column(db.Integer, db.ForeignKey("proyectos.id"), nullable=False)
    imagen = db.Column(db.String(255), nullable=False)  # nombre de archivo en static/uploads
    orden = db.Column(db.Integer, default=0, nullable=False)  # posición dentro del carrusel


class BlogPost(db.Model):
    """Cada publicación en la sección Blog."""
    __tablename__ = "blog_posts"

    id = db.Column(db.Integer, primary_key=True)
    titulo = db.Column(db.String(200), nullable=False)
    contenido = db.Column(db.Text, nullable=False)
    imagen = db.Column(db.String(255), nullable=True)  # opcional
    autor = db.Column(db.String(80), nullable=True)
    fecha_publicacion = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


class Miembro(db.Model):
    """Cada persona que forma parte del equipo, mostrada como una 'carta'
    en la página de Equipo. Administrable por los administradores (CRUD)."""
    __tablename__ = "miembros_equipo"

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(120), nullable=False)
    rol = db.Column(db.String(120), nullable=False)          # ej. "Agente Inmobiliario"
    descripcion = db.Column(db.Text, nullable=True)            # breve bio
    correo = db.Column(db.String(150), nullable=True)          # opcional
    foto = db.Column(db.String(255), nullable=False)           # nombre de archivo en static/uploads
    orden = db.Column(db.Integer, default=0, nullable=False)   # para controlar el orden en la grilla
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


class PropiedadCatalogo(db.Model):
    """Cada propiedad publicada en el Catálogo de Propiedades.
    Administrable por los administradores (CRUD)."""
    __tablename__ = "catalogo_propiedades"

    id = db.Column(db.Integer, primary_key=True)
    titulo = db.Column(db.String(150), nullable=False)
    descripcion = db.Column(db.Text, nullable=True)
    precio = db.Column(db.String(50), nullable=True)  # texto libre, ej. "$185,000" o "Consultar"
    imagen = db.Column(db.String(255), nullable=False)
    tipo = db.Column(db.String(40), nullable=True)    # Casa, Lote, Apartamento... (vacío = se deduce del título)
    zona = db.Column(db.String(120), nullable=True)   # municipio o colonia, ej. "Santa Tecla"
    fecha_publicacion = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    medios = db.relationship(
        "PropiedadMedio",
        backref="propiedad",
        order_by="PropiedadMedio.orden",
        cascade="all, delete-orphan",
    )


class PropiedadMedio(db.Model):
    """Fotos o videos EXTRA de una propiedad del catálogo (el primero va en
    PropiedadCatalogo.imagen y es la portada)."""
    __tablename__ = "catalogo_medios"

    id = db.Column(db.Integer, primary_key=True)
    propiedad_id = db.Column(db.Integer, db.ForeignKey("catalogo_propiedades.id"), nullable=False)
    archivo = db.Column(db.String(255), nullable=False)
    orden = db.Column(db.Integer, default=0, nullable=False)


class Ubicacion(db.Model):
    """Marcador del mapa de la página Ubicaciones (proyecto, oficina, terreno...).
    Lo administran los administradores directamente sobre el mapa."""
    __tablename__ = "ubicaciones"

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(150), nullable=False)
    tipo = db.Column(db.String(60), nullable=False, default="Proyecto")
    descripcion = db.Column(db.Text, nullable=True)
    lat = db.Column(db.Float, nullable=False)
    lng = db.Column(db.Float, nullable=False)
    imagen = db.Column(db.String(255), nullable=True)   # foto opcional de la tarjeta
    enlace = db.Column(db.String(255), nullable=True)   # botón opcional de la tarjeta (ruta interna)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


class Mensaje(db.Model):
    """Mensaje enviado desde el formulario de Contacto. Se guarda aquí además de
    enviarse por Formspree, para poder leerlo y gestionarlo desde el panel."""
    __tablename__ = "mensajes_contacto"

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(150), nullable=False)
    email = db.Column(db.String(150), nullable=False)
    telefono = db.Column(db.String(40), nullable=True)
    interes = db.Column(db.String(120), nullable=True)
    mensaje = db.Column(db.Text, nullable=False)
    leido = db.Column(db.Boolean, default=False, nullable=False)
    fecha = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
