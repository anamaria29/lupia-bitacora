// Utilidades sin dependencias externas.

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// Crea un elemento: el("div", {class: "x", onclick: fn}, hijo1, "texto", ...)
export function el(tag, attrs = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else if (k === "class") n.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(n.style, v);
    else if (v === true) n.setAttribute(k, "");
    else n.setAttribute(k, v);
  }
  for (const h of hijos.flat()) {
    if (h === null || h === undefined || h === false) continue;
    n.append(h instanceof Node ? h : document.createTextNode(String(h)));
  }
  return n;
}

export function partes(fechaIso) {
  const [a, m, d] = fechaIso.split("-").map(Number);
  return {a, m, d};
}

export function fechaCorta(fechaIso) {
  const {m, d} = partes(fechaIso);
  return `${d} ${MESES[m - 1]}`;
}

export function fechaLarga(fechaIso, diaSemana) {
  const {a, m, d} = partes(fechaIso);
  return `${diaSemana ? diaSemana + " " : ""}${d} de ${MESES_LARGOS[m - 1]} de ${a}`;
}

export function mesCorto(fechaIso) {
  return MESES[partes(fechaIso).m - 1];
}

export function pct(v) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${v.toLocaleString("es-CR", {maximumFractionDigits: 1})} %`;
}

export function numero(v) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return v.toLocaleString("es-CR");
}

// Nivel 0–3 según la posición del nivel de actividad en la lista del método.
export function indiceNivel(nombre, niveles) {
  const i = niveles.findIndex((n) => n.nombre === nombre);
  return i < 0 ? -1 : i;
}

export function leerGuardado(clave, defecto) {
  try {
    const v = localStorage.getItem(clave);
    return v ? JSON.parse(v) : defecto;
  } catch {
    return defecto;
  }
}

export function guardar(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

export const CLAVE_EVIDENCIA = "lupia-bitacora-evidencia";

export function actualizarContadorEvidencia() {
  const n = leerGuardado(CLAVE_EVIDENCIA, []).length;
  for (const a of document.querySelectorAll(".cabecera nav a")) {
    const destino = a.getAttribute("href").split("/").pop();
    if (destino === "evidencia.html") {
      a.textContent = n > 0 ? `Evidencia (${n})` : "Evidencia";
    }
  }
}

// Marca en la cabecera la página actual y actualiza el contador de evidencia.
export function marcarPagina() {
  const actual = location.pathname.split("/").pop() || "index.html";
  for (const a of document.querySelectorAll(".cabecera nav a")) {
    const destino = a.getAttribute("href").split("/").pop();
    if (destino === actual || (actual === "" && destino === "index.html")) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  actualizarContadorEvidencia();
}

export function mayuscula(texto) {
  return texto ? texto[0].toUpperCase() + texto.slice(1) : texto;
}
