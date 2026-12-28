# Hojas de ejército para Spearhead

Genera un PDF A4 de una sola página con todo lo que hace falta para jugar un ejército de Spearhead (Warhammer Age of Sigmar): unidades y armas, rasgos de batalla, habilidades de regimiento, mejoras, habilidades de unidad y glosario de habilidades de arma. Los 55 ejércitos, en español o en inglés y con colores personalizables. Con «Exportar varias hojas» eliges varios ejércitos y salen todos en un solo PDF, una página por ejército.

Incluye también un modo de juego equilibrado: guardas en tu navegador tantos ejércitos como quieras, formas regimientos con las reglas de composición de ejército, la página suma los puntos y avisa de lo que no cumple, y el PDF lleva la lista más una ficha por cada unidad distinta. Puedes limitar los desplegables a las unidades de tu inventario. Están las 25 facciones con sus fichas, salvo tres unidades que Wahapedia no tiene (Azote de Aqshy Embelesadora Infernal, Rey Tumulario en Montura Esquelética y Mandamaloz Matamoztruz). No incluye Ejércitos ni Regimientos de Renombre, Leyendas, ni las fichas de manifestaciones y terreno.

Y un inventario personal: apunta qué unidades tienes en la wishlist, por montar, por pintar o pintadas, y la página suma por facción los puntos de las que tienes. En «Mis Spearheads» añades las cajas que tienes, repetidas si hace falta, y ves qué porcentaje de sus unidades está pintado, por caja y en total; va aparte del inventario de unidades. Todo se guarda solo en tu navegador, con una copia de seguridad común para exportar e importar.

## Uso

Abre `index.html` en el navegador. No necesita instalación, servidor ni conexión.

La franja de color de cada habilidad indica cuándo se usa: dorado, héroe; gris, movimiento; azul, disparo; naranja, carga; rojo, combate; violeta, final del turno; marrón, inicio de ronda o turno; negro, despliegue; rosa, reacción; verde, pasiva.

## Estructura

- `js/sheet.js`: maquetación. Calcula la hoja una vez y la pinta igual en la vista previa y en el PDF; ajusta el tamaño del texto para que quepa en una página.
- `js/app.js`: interfaz.
- `js/roster.js`: reglas del juego equilibrado (qué cabe en cada regimiento, puntos y avisos), sin interfaz.
- `js/matched.js` y `js/matched-sheet.js`: interfaz y maquetación del juego equilibrado.
- `js/inventory.js`: inventario personal y copia de seguridad.
- `js/spearheads.js`: Spearheads en propiedad y su progreso de pintura.
- `js/export.js`: ventana para exportar varias hojas de Spearhead a un solo PDF.
- `data/matched.js`: unidades, puntos y opciones de regimiento. Generado, no editar.
- `data/cards/`: fichas de cada facción, que se cargan al elegirla. Generado, no editar.
- `data/generated.js`: ejércitos en los dos idiomas. Generado, no editar.
- `data/glossary.js`: resúmenes propios de habilidades de arma y recordatorio de partida, y colores de cada facción.

## Actualizar los datos

Cuando Games Workshop publique ejércitos o erratas (hace falta Python y `pip install pymupdf`):

    python tools/build.py [carpeta de caché]

Consulta el catálogo de descargas de Warhammer Community, baja los PDF de Spearhead en inglés y en español (cerca de 1 GB la primera vez; se guardan en la carpeta temporal si no se indica otra) y reescribe `data/generated.js`. Al terminar lista con `revisar` las diferencias entre los dos idiomas, y con `aviso` los textos que ha descartado. Un ejército sin PDF en español (hoy, solo Starscale Warhost) usa la traducción no oficial de `tools/spearhead_es/` hasta que se publique. Una facción nueva necesita además sus colores en `data/glossary.js`.

Cada idioma conserva lo que dice su PDF, aunque no coincidan: el Herrero de Batalla de Portahachas Buscasagas tiene 5 ataques en el inglés y 4 en el español.

Para el juego equilibrado:

    python tools/build_matched.py [carpeta de caché]

Baja los Perfiles de batalla de Warhammer Community y los datos de Wahapedia, y reescribe `data/matched.js` y `data/cards/`. Los puntos salen del PDF inglés, porque el español lleva algunos sin actualizar; los nombres en español, de `tools/names_es.json`. La traducción de las fichas, no oficial, está en `tools/es/`, un archivo por facción (nombres, habilidades, armas, equipo y momentos de uso); lo que una facción no tenga se toma de las demás. Si cambia un texto en inglés, sale sin traducir y queda apuntado en `pendientes.json`, en la carpeta de caché.

## Licencias

jsPDF (MIT), Barlow Condensed y Germania One (OFL), en `vendor/`. Proyecto de fans no oficial. Los nombres y textos de las reglas de cada ejército son de Games Workshop Ltd., igual que las marcas Warhammer Age of Sigmar y Spearhead. Las fichas del juego equilibrado: powered by [Wahapedia](https://wahapedia.ru/aos4/).
