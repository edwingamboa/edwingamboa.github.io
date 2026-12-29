# edwingamboa.github.io

Portada de las páginas publicadas en <https://edwingamboa.github.io/>. Es HTML y CSS sin dependencias ni compilación.

## Agregar una página

1. Copiá un bloque `<li class="obra">` en `index.html` y cambiá enlace, título y descripción. Agregá el enlace al código solo si el repositorio es público.
2. Agregá su nombre en `herramientas/miniaturas.cjs`.
3. Tomá la miniatura: `node herramientas/miniaturas.cjs nombre-del-repo` (necesita Playwright).

Para mostrar varias fotos, poné una lista de escenas en `herramientas/miniaturas.cjs` (salen `nombre.jpg`, `nombre-2.jpg`…) y copiá el bloque `<div class="fotos">` de Sofis Land. El script de `index.html` le pone las flechas y los puntos.

`StrongShot/`, `EPOC_PMs_Viewer/` y `EPOC_PMs_Viewer_Dev/` son páginas anteriores que siguen publicadas en sus mismas direcciones.
