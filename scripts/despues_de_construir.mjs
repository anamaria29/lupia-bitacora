// Pasos después de `observable build`:
// 1) copia las fotos procesadas al sitio (se cargan por nombre desde los datos);
// 2) idioma español y zoom libre en el celular (accesibilidad).
import {cpSync, existsSync, readdirSync, readFileSync, writeFileSync} from "node:fs";
if (!existsSync("src/fotos")) throw new Error("Falta src/fotos: corra antes scripts/procesar_fotos.py");
cpSync("src/fotos", "dist/fotos", {recursive: true});
for (const archivo of readdirSync("dist").filter((a) => a.endsWith(".html"))) {
  const ruta = `dist/${archivo}`;
  const html = readFileSync(ruta, "utf8").replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1">')
    .replace(/<html(\s[^>]*)?>/, (m) => (m.includes("lang=") ? m : m.replace("<html", '<html lang="es"')));
  writeFileSync(ruta, html);
}
console.log("fotos copiadas; idioma y zoom corregidos");
