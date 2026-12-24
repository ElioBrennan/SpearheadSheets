# Hojas de ejército para Spearhead

Genera un PDF A4 de una sola página con todo lo que hace falta para jugar un ejército de Spearhead (Warhammer Age of Sigmar): unidades y armas, rasgos de batalla, habilidades de regimiento, mejoras, habilidades de unidad y glosario de habilidades de arma. Los 43 ejércitos, en español o en inglés y con colores personalizables.

## Uso

Abre `index.html` en el navegador. No necesita instalación, servidor ni conexión.

La franja de color de cada habilidad indica cuándo se usa: dorado, héroe; gris, movimiento; azul, disparo; naranja, carga; rojo, combate; violeta, final del turno; marrón, inicio de ronda o turno; negro, despliegue; rosa, reacción; verde, pasiva.

## Estructura

- `js/sheet.js`: maquetación. Calcula la hoja una vez y la pinta igual en la vista previa y en el PDF; ajusta el tamaño del texto para que quepa en una página.
- `js/app.js`: interfaz y buscador de habilidades.
- `data/generated.js`: ejércitos en los dos idiomas. Generado, no editar.
- `data/glossary.js`: resúmenes propios de habilidades de arma, claves y recordatorio de partida, y colores de cada facción.

## Actualizar los datos

Cuando Games Workshop publique ejércitos o erratas (hace falta Python y `pip install pymupdf`):

    python tools/build.py [carpeta de caché]

Consulta el catálogo de descargas de Warhammer Community, baja los PDF de Spearhead en inglés y en español (cerca de 1 GB la primera vez; se guardan en la carpeta temporal si no se indica otra) y reescribe `data/generated.js`. Al terminar lista con `revisar` las diferencias entre los dos idiomas, y con `aviso` los textos que ha descartado. Una facción nueva necesita además sus colores en `data/glossary.js`.

Cada idioma conserva lo que dice su PDF, aunque no coincidan: el Herrero de Batalla de Portahachas Buscasagas tiene 5 ataques en el inglés y 4 en el español.

## Licencias

jsPDF (MIT), Barlow Condensed y Germania One (OFL), en `vendor/`. Proyecto de fans no oficial. Los nombres y textos de las reglas de cada ejército son de Games Workshop Ltd., igual que las marcas Warhammer Age of Sigmar y Spearhead.
