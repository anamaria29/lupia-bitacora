import {el, fechaCorta, fechaLarga, pct, numero} from "./util.js";

function tabla(encabezados, filas) {
  return el("table", {class: "tabla"},
    el("thead", {}, el("tr", {}, ...encabezados.map((h) => el("th", {scope: "col"}, h)))),
    el("tbody", {}, ...filas.map((f) => el("tr", {}, ...f.map((c) => el("td", {}, c))))));
}

export function montarMetodo(raiz, {fotos, dias, traza}) {
  const u = traza.umbrales;
  const niveles = u.actividad.niveles;
  const cuenta = (pred) => fotos.filter(pred).length;
  const conteoNivel = niveles.map((n, i) => {
    const hasta = niveles[i + 1] ? `menos de ${niveles[i + 1].desde} %` : "o más";
    return [n.nombre, `${n.desde} % ${hasta}`, numero(cuenta((f) => f.actividad === n.nombre))];
  });
  const dudosos = fotos.filter((f) => !f.comparacion_confiable);
  const incompletos = dias.filter((d) => d.incompleto);
  const sinFotos = dias.filter((d) => d.estado !== "con foto");
  const maxDesp = Math.max(...fotos.map((f) => f.desplazamiento_px));
  const cal = u.calidad;

  raiz.replaceChildren(
    el("h1", {class: "titulo-obra"}, "Método"),
    el("p", {class: "subtitulo"}, "Qué datos usa la herramienta, cómo se calcularon y qué no pueden decir."),

    el("h2", {}, "Para quién es"),
    el("p", {}, "Para el fiscalizador de la Contraloría que revisa el avance de una obra con las fotos de la cámara dIAra. No es una herramienta para la ciudadanía."),

    el("h2", {}, "De dónde salen las fotos"),
    el("p", {}, `${traza.fuente.nombre}. Obra: ${traza.fuente.obra.toLowerCase()}. ${traza.fuente.nota}`),

    el("h2", {}, "Qué tramo de fotos se usa (la traza)"),
    el("p", {}, `Del ${fechaLarga(traza.traza.inicio)} al ${fechaLarga(traza.traza.fin)}: ${traza.dias_calendario} días, ${traza.dias_con_foto} con foto. ${traza.traza.motivo}`),
    el("p", {}, `Se usa una foto por día, la más cercana a las ${traza.traza.hora_objetivo}. Si esa foto sale mala, se usa la siguiente más cercana. Fotos descartadas:`),
    traza.descartadas.length
      ? tabla(["Día", "Foto descartada", "Por qué"], traza.descartadas.map((d) => [fechaCorta(d.fecha), d.archivo_original, `${d.motivo} (calidad: ${d.calidad}; ${d.calidad_motivo})`]))
      : el("p", {}, "Ninguna."),

    el("h2", {}, "Cómo se calcula cada dato"),
    tabla(["Dato", "Cómo se calcula", "Límite"], [
      ["Fecha y hora", "Del nombre del archivo (AAAAMMDD-HHMMSS).", "Es la hora de la cámara."],
      ["Días sin fotos", "Días que no tienen carpeta en Drive.", `${sinFotos.length} días: ${sinFotos.map((d) => fechaCorta(d.fecha)).join(", ")}. No dicen nada sobre si hubo trabajo.`],
      ["Día incompleto", u.dia_incompleto.nota, `${incompletos.length} días: ${incompletos.map((d) => `${fechaCorta(d.fecha)} (${d.fotos_tomadas} fotos)`).join(", ") || "ninguno"}.`],
      ["Calidad", `Nitidez (cuánto detalle tienen los bordes, comparada con la foto típica de la traza), brillo y contraste. Mala: brillo menor a ${cal.brillo_min} % o mayor a ${cal.brillo_max} %, contraste menor a ${cal.contraste_min} % o nitidez menor a ${cal.nitidez_relativa_mala * 100} % de lo normal. Regular: nitidez menor a ${cal.nitidez_relativa_regular * 100} % o brillo fuera de ${cal.brillo_regular_min}–${cal.brillo_regular_max} %.`, `Buena: ${cuenta((f) => f.calidad === "buena")} · regular: ${cuenta((f) => f.calidad === "regular")} · mala: ${cuenta((f) => f.calidad === "mala")}. La lluvia baja la nitidez.`],
      ["Ángulo", `Cuánto se movió la imagen respecto a la foto del ${fechaCorta(traza.referencia)}, medido en una zona que no cambia (vallas y montañas). Se acepta hasta ${u.angulo.desplazamiento_max_px} px.`, `El mayor movimiento fue de ${numero(maxDesp)} px: todas las fotos tienen el mismo ángulo.`],
      ["Cambio", `Porcentaje de la zona de obra (puente, estribos y cauce) que cambió de forma o de tono respecto a la foto anterior. No cuenta personas ni vehículos de paso. Antes de comparar, las fotos se alinean y se iguala la luz.`, "La luz, la lluvia y las sombras también producen cambio. Es una pista para saber qué días mirar, no una medida del avance."],
      ["Comparación poco confiable", `Se marca cuando las dos fotos se tomaron con más de ${u.comparacion_confiable.max_diferencia_hora_min} min de diferencia, con brillo muy distinto (más de ${u.comparacion_confiable.max_diferencia_brillo} puntos) o con días sin fotos en medio.`, `${dudosos.length} días: ${dudosos.map((f) => fechaCorta(f.fecha)).join(", ") || "ninguno"}.`]
    ]),
    el("p", {}, "Niveles de cambio usados en la línea de tiempo:"),
    tabla(["Nivel", "Cambio en la zona de obra", "Días"], conteoNivel),

    el("h2", {}, "Días sin trabajo y días sin fotos"),
    el("p", {class: "nota-limite"}, "Con una sola foto al día no se puede afirmar que un día no hubo trabajo: puede que se trabajara antes o después del mediodía. La herramienta muestra «sin cambio visible» como una pista para revisar, y marca aparte (rayado) los días en que no hay fotos."),

    el("h2", {}, "Privacidad"),
    el("p", {}, `Las fotos publicadas están reducidas a ${fotos[0].ancho} px de ancho. Se difuminan los vehículos y personas que aparecen solo ese día y las personas con chaleco reflectivo, aunque no se muevan. A ese tamaño no se leen placas ni se reconocen caras. Cada foto se revisó a ojo y se taparon a mano las personas o vehículos que la detección automática no tapó.`),

    el("h2", {}, "Cómo se generó"),
    el("p", {}, `Un programa en Python procesó las fotos una sola vez (${fechaLarga(traza.generado)}). Las fotos originales no se publican. Todos los números de la página salen de los archivos de datos; no hay datos escritos a mano en el código. Este prototipo se hizo con ayuda de Claude (IA).`)
  );
}
