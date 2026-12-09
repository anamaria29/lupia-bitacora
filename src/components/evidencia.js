import {el, fechaCorta, fechaLarga, pct, leerGuardado, guardar, mayuscula, CLAVE_EVIDENCIA, actualizarContadorEvidencia} from "./util.js";

function csv(valores) {
  return valores.map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`).join(",");
}

export function montarEvidencia(raiz, {fotos, dias}) {
  const porFecha = new Map(fotos.map((f) => [f.fecha, f]));
  const porDia = new Map(dias.map((d) => [d.fecha, d]));
  const lista = el("div", {class: "evidencia-lista"});
  const estado = el("p", {class: "pequeno", "aria-live": "polite"});
  let confirmar = null;

  const botonImprimir = el("button", {type: "button", class: "boton", onclick: () => window.print()}, "Imprimir o guardar en PDF");
  const botonCsv = el("button", {type: "button", class: "boton", onclick: descargar}, "Descargar tabla (CSV)");
  const botonBorrar = el("button", {type: "button", class: "boton", onclick: borrarTodo}, "Borrar todo");

  raiz.replaceChildren(
    el("h1", {class: "titulo-obra"}, "Evidencia"),
    el("p", {class: "subtitulo"}, "Días guardados para el informe. Se guardan solo en este navegador."),
    el("div", {class: "acciones no-imprimir"}, botonImprimir, botonCsv, botonBorrar),
    estado,
    lista
  );

  function items() {
    return leerGuardado(CLAVE_EVIDENCIA, []).filter((x) => porFecha.has(x.fecha));
  }

  function pintar() {
    actualizarContadorEvidencia();
    const guardados = items();
    lista.replaceChildren();
    botonImprimir.disabled = botonCsv.disabled = botonBorrar.disabled = !guardados.length;
    if (!guardados.length) {
      lista.append(el("p", {class: "nota-limite"}, "Todavía no hay días guardados. En la ",
        el("a", {href: "./index.html"}, "página principal"), ", elija un día, abra «Ver detalle del día» y use «Guardar como evidencia»."));
      return;
    }
    for (const g of guardados) {
      const f = porFecha.get(g.fecha);
      const d = porDia.get(g.fecha);
      lista.append(el("article", {class: "evidencia-item"},
        el("img", {src: f.foto, alt: `Foto del ${fechaLarga(f.fecha)}, ${f.hora}`, width: 240, height: 192, loading: "lazy"}),
        el("div", {},
          el("h2", {class: "ficha-fecha maquina"}, `${mayuscula(fechaLarga(f.fecha, d.dia_semana))} · ${f.hora}`),
          el("dl", {class: "datos"},
            el("dt", {}, "Cambio"), el("dd", {}, f.cambio_pct === null ? "primer día" : `${f.actividad} · ${pct(f.cambio_pct)} respecto al ${fechaCorta(f.comparado_con)}`),
            el("dt", {}, "Calidad"), el("dd", {}, `${f.calidad}${f.calidad_motivo ? ` (${f.calidad_motivo})` : ""}`),
            el("dt", {}, "Fotos del día"), el("dd", {}, `${d.fotos_tomadas} (de ${d.primera_hora} a ${d.ultima_hora})`),
            f.avisos.length ? [el("dt", {}, "Aviso"), el("dd", {}, f.avisos.join("; "))] : null,
            el("dt", {}, "Archivo"), el("dd", {}, f.archivo_original)),
          g.nota ? el("p", {class: "evidencia-nota"}, g.nota) : el("p", {class: "pequeno"}, "Sin nota."),
          el("button", {type: "button", class: "boton no-imprimir", onclick: () => quitar(g.fecha), "aria-label": `Quitar ${fechaLarga(g.fecha)} de la evidencia`}, "Quitar"))
      ));
    }
  }

  function quitar(fecha) {
    guardar(CLAVE_EVIDENCIA, leerGuardado(CLAVE_EVIDENCIA, []).filter((x) => x.fecha !== fecha));
    estado.textContent = `Se quitó el ${fechaLarga(fecha)}.`;
    pintar();
  }

  function borrarTodo() {
    if (!confirmar) {
      botonBorrar.textContent = "¿Seguro? Toque otra vez";
      confirmar = setTimeout(() => { confirmar = null; botonBorrar.textContent = "Borrar todo"; }, 4000);
      return;
    }
    clearTimeout(confirmar);
    confirmar = null;
    botonBorrar.textContent = "Borrar todo";
    guardar(CLAVE_EVIDENCIA, []);
    estado.textContent = "Se borró toda la evidencia.";
    pintar();
  }

  function descargar() {
    const filas = [csv(["fecha", "hora", "cambio_pct", "nivel", "comparado_con", "calidad", "avisos", "fotos_del_dia", "archivo_original", "nota"])];
    for (const g of items()) {
      const f = porFecha.get(g.fecha);
      const d = porDia.get(g.fecha);
      filas.push(csv([f.fecha, f.hora, f.cambio_pct, f.actividad, f.comparado_con, f.calidad, f.avisos.join("; "), d.fotos_tomadas, f.archivo_original, g.nota]));
    }
    const blob = new Blob(["﻿" + filas.join("\n")], {type: "text/csv;charset=utf-8"});
    const a = el("a", {href: URL.createObjectURL(blob), download: "evidencia-lupia.csv"});
    document.body.append(a);
    a.click();
    a.remove();
    estado.textContent = "Se descargó la tabla.";
  }

  pintar();
}
