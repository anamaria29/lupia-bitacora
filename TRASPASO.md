# Traspaso del proyecto LupIA · Bitácora de obra (Grupo 7, BCD 8215)

Estado al 6 dic 2026. Entrega de la Fase III: **9 dic 2026**.

## 1. Qué está hecho
- Herramienta para el **fiscalizador de la CGR** (no ciudadana), hecha desde cero.
- Traza: **3 oct – 19 nov 2025**, mismo ángulo de cámara, 45 fotos (una por día, cerca de las 12:00). Hueco sin fotos: 11–13 nov.
- El ángulo de la cámara cambia el **16 ene 2026** (no el 1 dic, como se creía antes).
- Páginas: **Principal** (resumen, línea de tiempo por día, visor, detalle con comparación y evidencia), **Método** y **Evidencia**.
- Fotos reducidas a 960 px, con personas y vehículos difuminados (automático + revisión a mano de las 45).
- Pruebas aprobadas: datos (pytest), accesibilidad axe WCAG 2.2 (0 errores), teclado, 390 y 1440 px.
- Vista previa privada en Claude (Luis puede compartirla desde claude.ai).

## 2. Decisiones aprobadas (modelo de Munzner)
- **Nivel 1:** un solo usuario, el fiscalizador.
- **Nivel 2:** solo fotos reales. Datos: fecha y hora, calidad, ángulo y cambio. Tareas: ver avance, comparar fechas, distinguir días sin fotos de días sin cambio, guardar evidencia.
- **Nivel 3:** tres capas (resumen → línea de tiempo y visor → detalle). Estética «bitácora de obra»: papel claro, tinta negra y azul de plano como único color.
- **Nivel 4:** Observable Framework, Python una sola vez, GitHub Pages.

## 3. Pendiente para el 9 dic (en orden)
1. Crear en GitHub (cuenta LuisR22518) el repo **público y vacío** `lupia-bitacora`.
2. Subir este repositorio: `git remote add origin https://github.com/LuisR22518/lupia-bitacora.git` y luego `git push -u origin main`.
3. En el repo: Settings → Pages → Source: **GitHub Actions**. El workflow construye y publica solo.
4. **Prueba de usabilidad con al menos 1 persona** (idealmente con perfil de fiscalizador). Sugerencia de tareas:
   - ¿Qué día hubo el mayor cambio?
   - ¿Qué días no tienen fotos y qué significa eso?
   - Compare el 8 y el 9 de octubre.
   - Guarde un día como evidencia con una nota.
   Anoten tiempos, errores y comentarios.
5. **Iterar:** cambiar algo según la prueba y anotar qué cambió y por qué.
6. **Informe de 2 páginas** con la **declaración de uso de IA**: la herramienta se hizo con ayuda de Claude.
7. Fase IV: defensa de 7 min (15 o 16 dic, sin confirmar).

## 4. Límites que hay que decir con honestidad
- Con una foto al día, el «cambio» es una **pista**: la luz y la lluvia también cuentan. La página marca las comparaciones poco confiables.
- No se puede afirmar «día sin trabajo», solo «sin cambio visible».
- Si hace falta actividad por hora, hay que bajar todas las fotos del día (opción B). Es posible, pero no está hecho.

## 5. Cómo trabajar con el código
```bash
npm ci && npm run build        # sitio en dist/
python3 -m pytest scripts/test_datos.py
# Reprocesar fotos (solo si cambian la traza o los umbrales):
python3 scripts/preparar_entrada.py privado/listado_drive.json privado/seleccion.json
python3 scripts/procesar_fotos.py --originales CARPETA_FOTOS_ORIGINALES
```
- Todo lo ajustable está en `scripts/config.json`: traza, umbrales, zonas y zonas difuminadas a mano.
- No escriban datos fijos en el código: todo sale de `src/data/*.json`.
- Las fotos originales están en la carpeta de Drive del profesor (imagenes_tratadas). **No las suban al repo ni enlacen la carpeta.**
- La carpeta `privado/` del zip tiene el listado de Drive con los ids de los archivos. **No va al repo.**

## 6. Reglas de trabajo del grupo
- Nivel por nivel; no construir sin aprobación de Luis.
- Commits a nombre de **Luis <lrojas118770325@gmail.com>**, sin líneas de coautoría.
