# Skills de diseño del proyecto

Estas skills se cargan solas en cualquier sesión de Claude Code (o de Claude con este repositorio)
que trabaje sobre `cpinmobiliaria`. No forman parte de la web: Flask no las sirve ni las usa.

| Carpeta | Skill | Origen | Licencia |
|---|---|---|---|
| `impeccable/` | `/impeccable` (critique, audit, polish, typeset…) | github.com/pbakaus/impeccable · v4.13.16 (commit e27f603ee, 18-dic-2026) | Apache 2.0 |
| `design-taste-frontend/` | `/design-taste-frontend` (Taste Skill 2.6) | github.com/Leonxlnx/taste-skill · commit bada7b70 (17-dic-2026) | MIT |

## Nota sobre Taste
No se incluyó su carpeta `assets/` (112 MB de fotos, íconos y ejemplos) para no inflar el
repositorio que PythonAnywhere descarga con `git pull`. La crítica, la dirección de diseño y los
verificadores (`scripts/consistency.mjs`, `scripts/copy-lint.mjs`, `scripts/perf.mjs`) funcionan sin ella.
Si alguna vez se necesita, se baja con:

```bash
git clone --depth 1 https://github.com/Leonxlnx/taste-skill /tmp/taste
cp -r /tmp/taste/skills/taste-skill/assets .claude/skills/design-taste-frontend/
```
(y no se sube al repositorio).

## Actualizar
Volver a copiar la carpeta de la skill desde su repositorio de GitHub y anotar aquí el nuevo commit.
Los scripts de ambas necesitan Node 22 o más nuevo y Chromium (Playwright) para las revisiones en el navegador.
