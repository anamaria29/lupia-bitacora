import {el, fechaCorta, fechaLarga, mesCorto, pct, numero, indiceNivel, leerGuardado, guardar, mayuscula, CLAVE_EVIDENCIA, actualizarContadorEvidencia} from "./util.js";

const VELOCIDAD_MS = 700;

export function montarBitacora(raiz, {fotos, dias, traza}) {
  const niveles = traza.umbrales.actividad.niveles;
  const porFecha = new Map(fotos.map((f) => [f.fecha, f]));
  const conFoto = dias.filter((d) => d.estado === "con foto");
  const sinFotos = dias.filter((d) => d.estado !== "con foto");
  const sinCambio = fotos.filter((f) => f.actividad === niveles[0].nombre);
  const confiables = fotos.filter((f) => f.cambio_pct !== null && f.comparacion_confiable);
  const mayor = confiables.reduce((a, b) => (b.cambio_pct > (a?.cambio_pct ?? -1) ? b : a), null);
  const ultima = fotos[fotos.length - 1];

  const estado = {
    i: dias.findIndex((d) => d.fecha === ultima.fecha),
    jugando: null,
    resaltar: false,
    detalle: false,
    comparar: null
  };

  // ---------- Capa 1: resumen ----------
  const irAMayorCambio = () => {
    if (!mayor) return;
    const idxMayor = dias.findIndex((d) => d.fecha === mayor.fecha);
    if (idxMayor < 0) return;
    estado.detalle = true;
    seleccionar(idxMayor, true);
    detalle.scrollIntoView({behavior: "smooth", block: "start"});
  };

 const parrafoFrase = el("p", {class: "frase"},
    `Del ${fechaCorta(traza.traza.inicio)} al ${fechaCorta(traza.traza.fin)} de ${traza.traza.fin.slice(0, 4)} hay foto del mediodía en ${conFoto.length} de ${dias.length} días. `
  );
  if (mayor) {
    parrafoFrase.append(
      "El cambio más grande se vio el ",
      el("button", {
        type: "button",
        class: "enlace-accion",
        onclick: irAMayorCambio,
        title: `Ir al ${fechaLarga(mayor.fecha)} (${pct(mayor.cambio_pct)}) y abrir detalle`
      }, fechaCorta(mayor.fecha)),
      ". "
    );
  }
  parrafoFrase.append(`${sinFotos.length} días no tienen fotos y en ${sinCambio.length} no se ve cambio.`);

  const cifra = (n, texto, clase) => el("div", {class: `cifra ${clase || ""}`}, el("span", {class: "cifra-n"}, numero(n)), el("span", {class: "cifra-t"}, texto));

  const encabezado = el("header", {class: "encabezado"},
    el("h1", {class: "titulo-obra"}, traza.fuente.obra),
    el("p", {class: "subtitulo"}, `${fechaLarga(traza.traza.inicio)} – ${fechaLarga(traza.traza.fin)} · una foto por día cerca de las ${traza.traza.hora_objetivo} · `,
      el("a", {href: "./metodo.html"}, "cómo se calculó")));

  const resumen = el("section", {class: "capa capa-resumen", "aria-labelledby": "t-resumen"},
    el("div", {class: "resumen-texto"},
      el("h2", {id: "t-resumen", class: "rotulo"}, "Resumen"),
      parrafoFrase,
      el("div", {class: "cifras"},
        cifra(conFoto.length, "días con foto"),
        cifra(sinFotos.length, "días sin fotos", "cifra-sin"),
        cifra(sinCambio.length, "días sin cambio visible"))
    ),
    el("figure", {class: "ultima"},
      el("button", {class: "ultima-boton", type: "button", "aria-label": `Ver la última foto, ${fechaLarga(ultima.fecha)}`, onclick: () => seleccionar(dias.findIndex((d) => d.fecha === ultima.fecha), true)},
        el("img", {src: ultima.mini, alt: `Última foto de la traza, ${fechaLarga(ultima.fecha)}`, width: 240, height: 192, loading: "lazy"})),
      el("figcaption", {}, el("span", {class: "maquina"}, `${fechaCorta(ultima.fecha)} · ${ultima.hora}`), " última foto"))
  );

  // ---------- Capa 2: línea de tiempo y visor ----------
  const tira = el("div", {class: "dias", role: "group", "aria-label": "Un cuadro por día. Elija un día para verlo."});
  const meses = el("div", {class: "meses", "aria-hidden": "true"});
  const semana = el("div", {class: "semana", "aria-hidden": "true"});
  let mesPrevio = "";
  const botones = dias.map((d, i) => {
    const f = porFecha.get(d.fecha);
    const nivel = f ? indiceNivel(f.actividad, niveles) : -1;
    const clase = ["dia", d.estado === "con foto" ? `nivel-${Math.max(nivel, 0)}` : "sin-fotos", d.fin_de_semana ? "finde" : "",
      f && f.cambio_pct === null ? "primero" : "", f && !f.comparacion_confiable ? "dudoso" : ""].join(" ");
    const etiqueta = `${fechaLarga(d.fecha, d.dia_semana)}: ${d.estado === "con foto" ? f.actividad : "sin fotos"}${f && !f.comparacion_confiable ? ", comparación poco confiable" : ""}`;
    const b = el("button", {class: clase, type: "button", "aria-label": etiqueta, title: etiqueta, onclick: () => seleccionar(i, true)},
      el("span", {class: "dia-n"}, String(Number(d.fecha.slice(8)))));
    tira.append(b);
    const mes = mesCorto(d.fecha);
    meses.append(el("span", {class: "mes"}, mes !== mesPrevio ? mes : ""));
    mesPrevio = mes;
    semana.append(el("span", {class: d.fin_de_semana ? "finde-marca" : ""}, d.fin_de_semana ? d.dia_semana[0].toUpperCase() : ""));
    return b;
  });

  for (const fila of [meses, tira, semana]) fila.style.setProperty("--n", dias.length);

  const leyenda = el("ul", {class: "leyenda", "aria-label": "Leyenda"},
    ...niveles.map((n, j) => el("li", {}, el("span", {class: `muestra nivel-${j}`}), n.nombre)),
    el("li", {}, el("span", {class: "muestra sin-fotos"}), "sin fotos"),
    el("li", {}, el("span", {class: "muestra dudoso"}), "comparación poco confiable"));

  const barra = el("input", {type: "range", min: 0, max: dias.length - 1, step: 1, value: estado.i, class: "barra", "aria-label": "Día", oninput: (e) => seleccionar(Number(e.target.value), false)});
  const botonPlay = el("button", {type: "button", class: "boton", "aria-pressed": "false", onclick: alternarJugar}, "▶ Reproducir");
  const botonPrev = el("button", {type: "button", class: "boton", "aria-label": "Día anterior", onclick: () => seleccionar(estado.i - 1, true)}, "◀");
  const botonSig = el("button", {type: "button", class: "boton", "aria-label": "Día siguiente", onclick: () => seleccionar(estado.i + 1, true)}, "▶");

  // Desplegable de fecha: alternativa a la línea de tiempo, sincronizada con ella.
  const selectFecha = el("select", {class: "selector", id: "elegir-fecha", onchange: (e) => seleccionar(Number(e.target.value), true)},
    ...dias.map((d, i) => {
      const f = porFecha.get(d.fecha);
      const texto = `${mayuscula(d.dia_semana.slice(0, 3))} ${fechaCorta(d.fecha)} · ${f ? (f.cambio_pct === null ? "primer día" : f.actividad) : "sin fotos"}`;
      return el("option", {value: i}, texto);
    }));
  const elegirFecha = el("div", {class: "elegir-fecha"},
    el("label", {for: "elegir-fecha"}, "Ir a la fecha"), selectFecha);

  const imgVisor = el("img", {class: "foto", alt: "", width: 960, height: 768});
  const mapaVisor = el("img", {class: "mapa", alt: "", width: 960, height: 768, "aria-hidden": "true"});
  const vacio = el("div", {class: "vacio rayado"}, el("p", {}, "Sin fotos este día"), el("p", {class: "pequeno"}, "La cámara no subió ninguna foto. No es lo mismo que un día sin trabajo."));
  const sello = el("div", {class: "sello maquina", "aria-hidden": "true"});
  const marco = el("div", {class: "marco"}, imgVisor, mapaVisor, vacio, sello);
  const vivo = el("p", {class: "solo-lector", "aria-live": "polite"});

  const fichaFecha = el("h3", {class: "ficha-fecha maquina"});
  const fichaCuerpo = el("dl", {class: "ficha-datos"});
  const fichaAviso = el("p", {class: "aviso"});
  const botonResaltar = el("button", {type: "button", class: "boton", "aria-pressed": "false", onclick: () => { estado.resaltar = !estado.resaltar; pintar(); }}, "Resaltar cambios");
  const botonDetalle = el("button", {type: "button", class: "boton", "aria-expanded": "false", "aria-controls": "capa-detalle", onclick: () => { estado.detalle = !estado.detalle; pintar(); if (estado.detalle) detalle.scrollIntoView({behavior: "smooth", block: "start"}); }}, "Ver detalle del día");
  const ficha = el("aside", {class: "ficha", "aria-label": "Ficha del día"}, fichaFecha, fichaCuerpo, fichaAviso, el("div", {class: "acciones"}, botonResaltar, botonDetalle));

  const tiempo = el("section", {class: "capa capa-tiempo", "aria-labelledby": "t-tiempo"},
    el("h2", {id: "t-tiempo", class: "rotulo"}, "Línea de tiempo"),
    elegirFecha,
    el("div", {class: "tira-dias", tabindex: "-1"}, meses, tira, semana),
    leyenda,
    el("div", {class: "visor"},
      el("div", {class: "visor-foto"}, marco,
        el("div", {class: "controles"}, botonPrev, botonPlay, botonSig, barra)),
      ficha),
    vivo
  );

  // ---------- Capa 3: detalle ----------
  const contactos = el("div", {class: "contactos"});
  const selectComparar = el("select", {class: "selector", id: "comparar-fecha", onchange: (e) => { estado.comparar = e.target.value || null; pintarComparar(); }},
    el("option", {value: ""}, "Elija una fecha…"),
    ...fotos.map((f) => el("option", {value: f.fecha}, `${fechaCorta(f.fecha)} · ${f.hora}`)));
  const compA = el("img", {class: "comp-a", alt: "", width: 960, height: 768});
  const compB = el("img", {class: "comp-b", alt: "", width: 960, height: 768});
  const compEtA = el("span", {class: "comp-et comp-et-a maquina"});
  const compEtB = el("span", {class: "comp-et comp-et-b maquina"});
  const compCapa = el("div", {class: "comp-capa"}, compB);
  const deslizador = el("input", {type: "range", min: 0, max: 100, value: 50, class: "barra", "aria-label": "Mover la división entre las dos fechas", oninput: () => pintarCorte()});
  const comparador = el("div", {class: "comparador", hidden: true},
    el("div", {class: "comp-marco"}, compA, compCapa, compEtA, compEtB, el("div", {class: "comp-linea", "aria-hidden": "true"})),
    deslizador);
  const tablaDatos = el("dl", {class: "datos"});
  const nota = el("textarea", {id: "nota-evidencia", rows: 3, placeholder: "Ej.: se ve colocación de vigas; confirmar con la bitácora del contratista."});
  const mensajeEvidencia = el("p", {class: "pequeno", "aria-live": "polite"});
  const botonGuardar = el("button", {type: "button", class: "boton boton-tinta", onclick: guardarEvidencia}, "Guardar como evidencia");

  const detalle = el("section", {class: "capa capa-detalle", id: "capa-detalle", hidden: true, "aria-labelledby": "t-detalle"},
    el("h2", {id: "t-detalle", class: "rotulo"}, "Detalle del día"),
    el("div", {class: "detalle-grilla"},
      el("div", {},
        el("h3", {class: "subrotulo"}, "Días alrededor"),
        contactos,
        el("h3", {class: "subrotulo"}, el("label", {for: "comparar-fecha"}, "Comparar con otra fecha")),
        selectComparar,
        comparador),
      el("div", {},
        el("h3", {class: "subrotulo"}, "Datos de la foto"),
        tablaDatos,
        el("h3", {class: "subrotulo"}, el("label", {for: "nota-evidencia"}, "Nota para el informe")),
        nota,
        botonGuardar,
        mensajeEvidencia)
    )
  );

  raiz.replaceChildren(encabezado, resumen, tiempo, detalle);

  // ---------- lógica ----------
  function seleccionar(i, detener) {
    if (i < 0 || i >= dias.length) return;
    if (detener) pararJugar();
    estado.i = i;
    pintar();
  }

  function alternarJugar() {
    if (estado.jugando) return pararJugar();
    if (estado.i >= dias.length - 1) estado.i = 0;
    estado.jugando = setInterval(() => {
      if (estado.i >= dias.length - 1) return pararJugar();
      estado.i += 1;
      pintar();
    }, VELOCIDAD_MS);
    botonPlay.textContent = "❚❚ Pausa";
    botonPlay.setAttribute("aria-pressed", "true");
    pintar();
  }

  function pararJugar() {
    if (estado.jugando) clearInterval(estado.jugando);
    estado.jugando = null;
    botonPlay.textContent = "▶ Reproducir";
    botonPlay.setAttribute("aria-pressed", "false");
  }

  function fila(dl, termino, valor) {
    dl.append(el("dt", {}, termino), el("dd", {}, valor));
  }

  function pintar() {
    const d = dias[estado.i];
    const f = porFecha.get(d.fecha);
    botones.forEach((b, j) => b.classList.toggle("actual", j === estado.i));
    const caja = tira.parentElement;
    const b = botones[estado.i];
    if (b.offsetLeft < caja.scrollLeft || b.offsetLeft + b.offsetWidth > caja.scrollLeft + caja.clientWidth) {
      caja.scrollLeft = b.offsetLeft - caja.clientWidth / 2;
    }
    botones.forEach((b, j) => (j === estado.i ? b.setAttribute("aria-current", "date") : b.removeAttribute("aria-current")));
    barra.value = estado.i;
    selectFecha.value = String(estado.i);
    botonPrev.disabled = estado.i === 0;
    botonSig.disabled = estado.i === dias.length - 1;

    fichaFecha.textContent = mayuscula(fechaLarga(d.fecha, d.dia_semana));
    fichaCuerpo.replaceChildren();
    fichaAviso.textContent = "";
    if (f) {
      imgVisor.src = f.foto;
      imgVisor.alt = `Foto de la obra, ${fechaLarga(d.fecha)}, ${f.hora}`;
      imgVisor.hidden = false;
      vacio.hidden = true;
      sello.textContent = `${fechaCorta(d.fecha)} ${d.fecha.slice(0, 4)} · ${f.hora}`;
      sello.hidden = false;
      const conMapa = estado.resaltar && f.mapa_cambio;
      mapaVisor.hidden = !conMapa;
      if (conMapa) mapaVisor.src = f.mapa_cambio;
      botonResaltar.disabled = !f.mapa_cambio;
      botonResaltar.setAttribute("aria-pressed", String(!!conMapa));

      fila(fichaCuerpo, "Foto", `${f.hora}${d.incompleto ? " · día incompleto" : ""}`);
      const nivel = indiceNivel(f.actividad, niveles);
      fila(fichaCuerpo, "Cambio", el("span", {}, el("span", {class: `muestra nivel-${Math.max(nivel, 0)}`}), f.cambio_pct === null ? "primer día de la traza" : `${f.actividad} · ${pct(f.cambio_pct)}`));
      if (f.comparado_con) fila(fichaCuerpo, "Respecto a", `${fechaCorta(f.comparado_con)}`);
      fila(fichaCuerpo, "Calidad", `${f.calidad}${f.calidad_motivo ? ` (${f.calidad_motivo})` : ""}`);
      if (f.avisos.length) fichaAviso.textContent = `Comparación poco confiable: ${f.avisos.join("; ")}.`;
      vivo.textContent = `${fechaLarga(d.fecha, d.dia_semana)}. ${f.cambio_pct === null ? "Primer día" : f.actividad}.`;
    } else {
      imgVisor.hidden = true;
      mapaVisor.hidden = true;
      vacio.hidden = false;
      sello.hidden = true;
      botonResaltar.disabled = true;
      fila(fichaCuerpo, "Estado", "sin fotos");
      fila(fichaCuerpo, "Qué significa", "La cámara no subió fotos ese día. No se puede saber si hubo trabajo.");
      vivo.textContent = `${fechaLarga(d.fecha, d.dia_semana)}. Sin fotos.`;
    }
    botonDetalle.setAttribute("aria-expanded", String(estado.detalle));
    botonDetalle.textContent = estado.detalle ? "Ocultar detalle" : "Ver detalle del día";
    detalle.hidden = !estado.detalle;
    if (estado.detalle) pintarDetalle(d, f);
  }

  function pintarDetalle(d, f) {
    contactos.replaceChildren();
    for (let j = Math.max(0, estado.i - 3); j <= Math.min(dias.length - 1, estado.i + 3); j++) {
      const dj = dias[j];
      const fj = porFecha.get(dj.fecha);
      contactos.append(el("button", {type: "button", class: `contacto ${j === estado.i ? "actual" : ""} ${fj ? "" : "rayado"}`, onclick: () => seleccionar(j, true)},
        fj ? el("img", {src: fj.mini, alt: "", width: 240, height: 192, loading: "lazy"}) : el("span", {class: "contacto-vacio"}, "sin fotos"),
        el("span", {class: "contacto-fecha maquina"}, `${dj.dia_semana.slice(0, 3)} ${fechaCorta(dj.fecha)}`)));
    }
    tablaDatos.replaceChildren();
    fila(tablaDatos, "Fotos tomadas ese día", d.fotos_tomadas ? `${d.fotos_tomadas} (de ${d.primera_hora} a ${d.ultima_hora})${d.incompleto ? " · incompleto" : ""}` : "ninguna");
    if (f) {
      fila(tablaDatos, "Ángulo", `${f.angulo} (se movió ${numero(f.desplazamiento_px)} px)`);
      fila(tablaDatos, "Nitidez", `${numero(f.nitidez)} % de lo normal en la traza`);
      fila(tablaDatos, "Brillo · contraste", `${pct(f.brillo)} · ${pct(f.contraste)}`);
      fila(tablaDatos, "Cambio en la zona de obra", f.cambio_pct === null ? "primer día" : `${pct(f.cambio_pct)} respecto al ${fechaCorta(f.comparado_con)}`);
      fila(tablaDatos, "Área difuminada", `${pct(f.zona_difuminada_pct)} de la foto (personas y vehículos)`);
      fila(tablaDatos, "Archivo original", f.archivo_original);
    }
    botonGuardar.disabled = !f;
    const previa = leerGuardado(CLAVE_EVIDENCIA, []).find((x) => x.fecha === d.fecha);
    nota.value = previa ? previa.nota : "";
    mensajeEvidencia.textContent = previa ? "Este día ya está en la evidencia; guardar de nuevo actualiza la nota." : "";

    estado.comparar = f && f.comparado_con ? f.comparado_con : null;
    selectComparar.value = estado.comparar || "";

    pintarComparar();
  }

  function pintarComparar() {
    const f = porFecha.get(dias[estado.i].fecha);
    const otra = estado.comparar && porFecha.get(estado.comparar);
    comparador.hidden = !(f && otra);
    if (!(f && otra)) return;
    const [antes, despues] = f.fecha < otra.fecha ? [f, otra] : [otra, f];
    compA.src = antes.foto;
    compA.alt = `Foto del ${fechaLarga(antes.fecha)}`;
    compB.src = despues.foto;
    compB.alt = `Foto del ${fechaLarga(despues.fecha)}`;
    compEtA.textContent = `◀ ${fechaCorta(antes.fecha)}`;
    compEtB.textContent = `${fechaCorta(despues.fecha)} ▶`;
    pintarCorte();
  }

  function pintarCorte() {
    const v = Number(deslizador.value);
    compCapa.style.clipPath = `inset(0 0 0 ${v}%)`;
    comparador.style.setProperty("--corte", `${v}%`);
  }

  function guardarEvidencia() {
    const d = dias[estado.i];
    const f = porFecha.get(d.fecha);
    if (!f) return;
    const lista = leerGuardado(CLAVE_EVIDENCIA, []);
    const resto = lista.filter((x) => x.fecha !== d.fecha);
    resto.push({fecha: d.fecha, nota: nota.value.trim(), guardado: new Date().toISOString()});
    resto.sort((a, b) => a.fecha.localeCompare(b.fecha));
    const ok = guardar(CLAVE_EVIDENCIA, resto);
    if (ok) actualizarContadorEvidencia();
    mensajeEvidencia.replaceChildren(ok
        ? el("span", {}, `Guardado. Hay ${resto.length} ${resto.length === 1 ? "día" : "días"} en la evidencia. `, el("a", {href: "./evidencia.html"}, "Ver evidencia"))
        : "Este navegador no permite guardar. Copie la nota a mano.");
  }

  tiempo.addEventListener("keydown", (e) => {
    if (e.target === barra || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA") return;
    if (e.key === "ArrowLeft") { seleccionar(estado.i - 1, true); e.preventDefault(); }
    if (e.key === "ArrowRight") { seleccionar(estado.i + 1, true); e.preventDefault(); }
  });

  pintar();
}
