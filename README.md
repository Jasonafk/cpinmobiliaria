# Sitio con panel de administración (Flask + PostgreSQL)

Este proyecto agrega a tu sitio HTML/CSS/JS un backend en **Flask** con:

- Página pública **Proyectos**: cualquier visitante ve las imágenes publicadas.
- Página pública **Blog**: cualquier visitante ve las publicaciones.
- Botón **"Editar"** que solo aparece si hay una sesión de administrador iniciada,
  y que lleva a un panel exclusivo para administradores (`/admin`) donde pueden:
  - Subir y eliminar imágenes de **Proyectos**.
  - Crear, editar y eliminar publicaciones del **Blog**.
- Todo se guarda en **PostgreSQL** (los datos: título, descripción, contenido,
  fechas, etc.). Las imágenes se guardan como archivos en `static/uploads/`
  y solo su **nombre de archivo** se guarda en la base de datos — esta es la
  práctica estándar (mucho más rápida que guardar el binario dentro de Postgres).

## 1. Estructura del proyecto

```
proyecto_flask/
├── app.py                  # Rutas públicas y de administrador
├── models.py                # Modelos de la base de datos (SQLAlchemy)
├── requirements.txt
├── .env.example              # Copia esto a ".env"
├── templates/
│   ├── base.html
│   ├── index.html
│   ├── proyectos.html        # público
│   ├── blog.html             # público
│   ├── blog_post.html        # público
│   ├── login.html
│   └── admin/
│       ├── dashboard.html
│       ├── proyectos_admin.html
│       ├── proyecto_form.html
│       ├── blog_admin.html
│       └── blog_form.html
└── static/
    ├── css/style.css
    ├── js/script.js
    └── uploads/              # aquí se guardan las imágenes subidas
```

## 2. Instalar dependencias

Se recomienda un entorno virtual:

```bash
python -m venv venv
source venv/bin/activate        # En Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## 3. Configurar PostgreSQL

Con PostgreSQL 18 instalado y corriendo, crea la base de datos:

```bash
psql -U postgres -c "CREATE DATABASE mi_base_datos;"
```

## 4. Variables de entorno

Copia `.env.example` a `.env` y edita los valores:

```bash
cp .env.example .env
```

Completa especialmente:
- `DATABASE_URL` con tu usuario/contraseña reales de PostgreSQL.
- `SECRET_KEY` con una cadena aleatoria larga.
- `ADMIN_USERNAME` / `ADMIN_PASSWORD` (credenciales del primer administrador).

## 5. Crear las tablas y el primer administrador

```bash
python -c "from app import app, db; app.app_context().push(); db.create_all()"
flask crear-admin
```

El comando `flask crear-admin` crea (o actualiza la contraseña de) el usuario
administrador usando `ADMIN_USERNAME` y `ADMIN_PASSWORD` de tu `.env`.
Puedes ejecutarlo varias veces para crear más de un administrador cambiando
esas variables antes de cada ejecución, o directamente insertando filas en
la tabla `usuarios` con una contraseña ya "hasheada" con
`werkzeug.security.generate_password_hash`.

## 6. Ejecutar el servidor

```bash
python app.py
```

Abre `http://localhost:5000` en tu navegador.

- `/proyectos` y `/blog` — visibles para cualquier persona.
- `/login` — inicio de sesión de administrador.
- `/admin` — panel de administración (requiere sesión iniciada).

## 7. Cómo funciona el control de acceso

- Los usuarios normales **nunca ven el botón "Editar"** ni pueden acceder a
  ninguna ruta que empiece con `/admin` — todas están protegidas con el
  decorador `@login_required` de Flask-Login, así que si alguien intenta
  entrar directamente a una URL de admin sin sesión, es redirigido a `/login`.
- El botón "Editar" en `proyectos.html` y `blog.html` solo se renderiza si
  `current_user.is_authenticated` es verdadero (ver esas plantillas).

## 8. Integrar con tu HTML/CSS/JS existente

Las plantillas actuales (`templates/`) son una base funcional y simple.
Para integrarlas con el diseño que ya tienes:

1. Copia tu CSS actual dentro de `static/css/` (puedes agregar más archivos
   `.css` y enlazarlos en `base.html`).
2. Copia tu JS actual dentro de `static/js/`.
3. Ajusta el HTML de `base.html`, `proyectos.html` y `blog.html` para que
   coincida con el diseño de tu sitio, manteniendo las etiquetas Jinja2
   (`{% %}` y `{{ }}`) que conectan con la base de datos.

## 9. Notas de seguridad para producción

- Cambia `debug=True` por `debug=False` antes de desplegar.
- Usa un servidor WSGI como Gunicorn en lugar de `python app.py`.
- Asegúrate de que `.env` nunca se suba a un repositorio público.
- Considera limitar el tamaño y tipo de archivo subido (ya se valida la
  extensión y hay un límite de 8 MB en `app.py`, ajústalo si lo necesitas).
