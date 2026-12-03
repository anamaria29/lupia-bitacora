# LupIA · Bitácora de obra

Herramienta para el **fiscalizador de la CGR**: muestra el avance de una obra (un puente) con las fotos de la cámara dIAra, una por día, del 3 de octubre al 19 de noviembre de 2025.

Proyecto integrador del curso BCD 8215 Visualización de Datos (LEAD), Grupo 7.

## Páginas

- **Principal**: resumen, línea de tiempo con un cuadro por día y detalle de cada día (comparar fechas, guardar evidencia).
- **Método**: cómo se calculó cada dato y qué no puede decir.
- **Evidencia**: días guardados para el informe (imprimir o descargar CSV).

## Cómo se generan los datos

Las fotos originales **no están en el repositorio**. Se procesan una sola vez:

```bash
python3 scripts/preparar_entrada.py LISTADO_DRIVE.json SELECCION.json   # resume el listado de Drive por día
python3 scripts/procesar_fotos.py --originales CARPETA_CON_LAS_FOTOS  # reduce, difumina y calcula
python3 -m pytest scripts/test_datos.py                                 # prueba los datos
```

Todo lo ajustable (traza, umbrales, zonas, colores de chaleco, zonas difuminadas a mano) está en `scripts/config.json`. La página no tiene datos escritos a mano: todo sale de `src/data/*.json`.

## Construir el sitio

```bash
npm ci
npm run build   # Observable Framework + copia de fotos a dist/
```

GitHub Actions construye y publica en GitHub Pages en cada push a `main`.

## Privacidad

Las fotos publicadas están reducidas a 960 px y tienen difuminadas las personas y los vehículos. No se publican las originales ni enlaces a la carpeta de Drive.
