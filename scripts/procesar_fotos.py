"""Procesa las fotos de la traza una sola vez.

Entrada:
  - carpeta con las fotos originales (no entran al repo)
  - scripts/entrada/drive_dias.json  (listado de Drive por día y foto elegida)
  - scripts/config.json              (traza, umbrales y zonas)
Salida (en src/):
  - fotos/AAAAMMDD.webp, fotos/mini/AAAAMMDD.webp, fotos/cambio/AAAAMMDD.png
  - data/dias.json, data/fotos.json, data/traza.json

Uso:  python3 scripts/procesar_fotos.py --originales RUTA
"""
import argparse
import datetime as dt
import json
import os

import cv2
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
DIAS_SEMANA = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]


def leer_json(ruta):
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def escribir_json(ruta, datos):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, indent=1)


def mascara_poligono(forma, puntos, escala=1):
    m = np.zeros(forma[:2], np.uint8)
    pts = (np.array(puntos, np.float32) / escala).astype(np.int32)
    cv2.fillPoly(m, [pts], 1)
    return m.astype(bool)


def normalizar(img_peq, zona):
    """Iguala brillo y contraste por canal dentro de la zona (quita parte del efecto de la luz)."""
    out = np.empty_like(img_peq, dtype=np.float32)
    for c in range(3):
        canal = img_peq[..., c].astype(np.float32)
        vals = canal[zona]
        out[..., c] = (canal - vals.mean()) / (vals.std() + 1e-6)
    return out


def calidad_foto(gris, cfg_cal, nitidez_mediana):
    brillo = float(gris.mean()) / 255 * 100
    contraste = float(gris.std()) / 255 * 100
    nitidez = float(cv2.Laplacian(gris, cv2.CV_64F).var())
    rel = nitidez / nitidez_mediana if nitidez_mediana else 0
    motivos = []
    nivel = "buena"
    if brillo < cfg_cal["brillo_min"]:
        motivos.append("muy oscura")
    if brillo > cfg_cal["brillo_max"]:
        motivos.append("sobreexpuesta")
    if contraste < cfg_cal["contraste_min"]:
        motivos.append("sin contraste")
    if rel < cfg_cal["nitidez_relativa_mala"]:
        motivos.append("borrosa")
    if motivos:
        nivel = "mala"
    else:
        if rel < cfg_cal["nitidez_relativa_regular"]:
            motivos.append("poco nítida")
        if brillo < cfg_cal["brillo_regular_min"]:
            motivos.append("oscura")
        if brillo > cfg_cal["brillo_regular_max"]:
            motivos.append("muy clara")
        if motivos:
            nivel = "regular"
    return {
        "brillo": round(brillo, 1),
        "contraste": round(contraste, 1),
        "nitidez": round(rel * 100),
        "calidad": nivel,
        "calidad_motivo": ", ".join(motivos),
    }


def desplazamiento(ref_gris, gris, caja):
    """Cuánto se movió la cámara respecto a la foto de referencia (en píxeles), medido en una zona fija."""
    x0, y0, x1, y1 = caja
    a = ref_gris[y0:y1, x0:x1].astype(np.float32)
    b = gris[y0:y1, x0:x1].astype(np.float32)
    ventana = cv2.createHanningWindow(a.shape[::-1], cv2.CV_32F)
    (dx, dy), _ = cv2.phaseCorrelate(a, b, ventana)
    return float(dx), float(dy)


def alinear(img, dx, dy):
    m = np.float32([[1, 0, -dx], [0, 1, -dy]])
    return cv2.warpAffine(img, m, (img.shape[1], img.shape[0]), borderMode=cv2.BORDER_REPLICATE)


def estructura(a, b, s=2.0):
    """Correlación local entre dos imágenes en gris: compara formas, no brillo."""
    ma, mb = cv2.GaussianBlur(a, (0, 0), s), cv2.GaussianBlur(b, (0, 0), s)
    va = cv2.GaussianBlur(a * a, (0, 0), s) - ma * ma
    vb = cv2.GaussianBlur(b * b, (0, 0), s) - mb * mb
    cov = cv2.GaussianBlur(a * b, (0, 0), s) - ma * mb
    sa, sb = np.sqrt(np.maximum(va, 0)), np.sqrt(np.maximum(vb, 0))
    return cov / (sa * sb + 1e-6), np.maximum(sa, sb)


def minutos(hhmm):
    return int(hhmm[:2]) * 60 + int(hhmm[3:5])


def nivel_actividad(cambio, niveles):
    nombre = niveles[0]["nombre"]
    for n in niveles:
        if cambio >= n["desde"]:
            nombre = n["nombre"]
    return nombre


def guardar_webp(img_bgr, ruta, ancho, calidad):
    h, w = img_bgr.shape[:2]
    alto = round(h * ancho / w)
    peq = cv2.resize(img_bgr, (ancho, alto), interpolation=cv2.INTER_AREA)
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    cv2.imwrite(ruta, peq, [cv2.IMWRITE_WEBP_QUALITY, calidad])
    return ancho, alto


def guardar_mapa_cambio(mascara_peq, ruta, ancho, alto):
    m = cv2.resize(mascara_peq.astype(np.float32), (ancho, alto), interpolation=cv2.INTER_LINEAR)
    m = cv2.GaussianBlur(m, (0, 0), 2)
    rgba = np.zeros((alto, ancho, 4), np.uint8)
    rgba[..., 0] = 191  # azul de plano (#1f4fbf) en BGR
    rgba[..., 1] = 79
    rgba[..., 2] = 31
    rgba[..., 3] = (np.clip(m, 0, 1) * 150).astype(np.uint8)
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    cv2.imwrite(ruta, rgba, [cv2.IMWRITE_PNG_COMPRESSION, 9])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--originales", required=True)
    ap.add_argument("--config", default=os.path.join(AQUI, "config.json"))
    ap.add_argument("--entrada", default=os.path.join(AQUI, "entrada", "drive_dias.json"))
    ap.add_argument("--salida", default=os.path.join(RAIZ, "src"))
    args = ap.parse_args()

    cfg = leer_json(args.config)
    drive = leer_json(args.entrada)
    an = cfg["analisis"]
    esc = an["escala"]

    inicio = dt.date.fromisoformat(cfg["traza"]["inicio"])
    fin = dt.date.fromisoformat(cfg["traza"]["fin"])
    calendario = [inicio + dt.timedelta(days=i) for i in range((fin - inicio).days + 1)]
    con_foto = [d for d in calendario if d.strftime("%Y%m%d") in drive["dias"]]

    # --- cargar fotos elegidas (y las descartadas, solo para calidad) ---
    originales = {}
    for d in con_foto:
        clave = d.strftime("%Y%m%d")
        nombre = drive["dias"][clave]["elegida"]["archivo"]
        img = cv2.imread(os.path.join(args.originales, nombre))
        if img is None:
            raise FileNotFoundError(nombre)
        originales[clave] = img
    forma = next(iter(originales.values())).shape
    for img in originales.values():
        assert img.shape == forma, "todas las fotos deben medir lo mismo"

    zona_obra = mascara_poligono(forma, cfg["zonas"]["obra"])
    zona_obj = mascara_poligono(forma, cfg["zonas"]["objetos"])
    zona_obra_p = mascara_poligono((forma[0] // esc, forma[1] // esc), cfg["zonas"]["obra"], esc)
    zona_obj_p = mascara_poligono((forma[0] // esc, forma[1] // esc), cfg["zonas"]["objetos"], esc)

    claves = [d.strftime("%Y%m%d") for d in con_foto]
    ref_gris = cv2.cvtColor(originales[cfg["referencia"]], cv2.COLOR_BGR2GRAY)
    movimiento = {k: desplazamiento(ref_gris, cv2.cvtColor(originales[k], cv2.COLOR_BGR2GRAY), cfg["zonas"]["estable"])
                  for k in claves}
    peq, gris_p = {}, {}
    for k in claves:
        alineada = alinear(originales[k], *movimiento[k])
        p = cv2.resize(alineada, (forma[1] // esc, forma[0] // esc), interpolation=cv2.INTER_AREA)
        gris_p[k] = cv2.cvtColor(p, cv2.COLOR_BGR2GRAY).astype(np.float32)
        peq[k] = cv2.GaussianBlur(normalizar(p, zona_obj_p), (0, 0), 1)

    # --- objetos de un solo día (carros, personas, máquinas de paso) ---
    # Un píxel es «de paso» si es distinto tanto del día anterior como del siguiente.
    # Así no se tapa lo que la obra deja puesto (vigas, losa, barandas).
    transitorio = {}
    for i, k in enumerate(claves):
        if 0 < i < len(claves) - 1:
            vecinos = (claves[i - 1], claves[i + 1])
        elif i == 0:
            vecinos = (claves[1], claves[2])
        else:
            vecinos = (claves[i - 1], claves[i - 2])
        difs = [np.sqrt(((peq[k] - peq[v]) ** 2).mean(axis=2)) for v in vecinos]
        m = (np.minimum(*difs) > an["umbral_transitorio"]) & zona_obj_p
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
        m = cv2.dilate(m, np.ones((3, 3), np.uint8), iterations=an["dilatar_transitorio_px"])
        # manchas enormes suelen ser cambios de luz o de la obra, no objetos de paso
        n, etiquetas, stats, _ = cv2.connectedComponentsWithStats(m)
        for j in range(1, n):
            if stats[j, cv2.CC_STAT_AREA] > an["transitorio_area_max"]:
                m[etiquetas == j] = 0
        transitorio[k] = m.astype(bool)

    # --- calidad, ángulo, cambio ---
    grises = {k: cv2.cvtColor(originales[k], cv2.COLOR_BGR2GRAY) for k in claves}
    nitidez_mediana = float(np.median([cv2.Laplacian(g, cv2.CV_64F).var() for g in grises.values()]))
    conf = cfg["comparacion_confiable"]

    hsv_cfg = cfg["chaleco"]
    fotos, mapas = [], {}
    previo = None
    for k in claves:
        info = drive["dias"][k]
        d = dt.datetime.strptime(k, "%Y%m%d").date()
        q = calidad_foto(grises[k], cfg["calidad"], nitidez_mediana)
        desp = round(float(np.hypot(*movimiento[k])), 1)
        hora = info["elegida"]["archivo"][9:15]
        hora = f"{hora[:2]}:{hora[2:4]}"

        cambio = None
        dias_desde = None
        avisos = []
        if previo is not None:
            z, textura = estructura(gris_p[k], gris_p[previo])
            forma_distinta = (z < an["cambio_estructura_zncc"]) & (textura > an["cambio_textura_min"])
            tono_distinto = np.sqrt(((peq[k] - peq[previo]) ** 2).mean(axis=2)) > an["cambio_intensidad"]
            valida = zona_obra_p & ~transitorio[k] & ~transitorio[previo]
            m = ((forma_distinta | tono_distinto) & valida).astype(np.uint8)
            m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
            cambio = round(float(m.sum()) / max(1, valida.sum()) * 100, 1)
            mapas[k] = m
            dias_desde = (d - dt.datetime.strptime(previo, "%Y%m%d").date()).days
            ant = fotos[-1]
            if abs(minutos(hora) - minutos(ant["hora"])) > conf["max_diferencia_hora_min"]:
                avisos.append(f"hora distinta a la foto anterior ({ant['hora']})")
            if abs(q["brillo"] - ant["brillo"]) > conf["max_diferencia_brillo"]:
                avisos.append("luz distinta a la foto anterior")
            if dias_desde > conf["max_dias"]:
                avisos.append(f"{dias_desde - 1} días sin fotos en medio")

        # personas con chaleco (aunque estén quietas)
        hsv = cv2.cvtColor(originales[k], cv2.COLOR_BGR2HSV)
        chal = np.zeros(forma[:2], np.uint8)
        for r in hsv_cfg["rangos"]:
            chal |= cv2.inRange(hsv, (r["h_min"], r["s_min"], r["v_min"]), (r["h_max"], 255, 255))
        chal = cv2.morphologyEx(chal, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
        n, _, stats, _ = cv2.connectedComponentsWithStats(chal)
        cajas = []
        for j in range(1, n):
            x, y, w, h, area = stats[j]
            if hsv_cfg["area_min_px"] <= area <= hsv_cfg["area_max_px"] and zona_obj[min(y + h // 2, forma[0] - 1), min(x + w // 2, forma[1] - 1)]:
                cajas.append((x, y, w, h))

        # difuminar: objetos de un día + chalecos (cuerpo completo) + zonas extra del config
        mascara = cv2.resize(transitorio[k].astype(np.uint8), (forma[1], forma[0]), interpolation=cv2.INTER_NEAREST)
        for x, y, w, h in cajas:
            lado = max(w, h)
            cv2.rectangle(mascara, (x - lado, y - 2 * lado), (x + w + lado, y + h + 4 * lado), 1, -1)
        for x0, y0, x1, y1 in cfg["zonas"]["difuminar_extra"].get(k, []):
            cv2.rectangle(mascara, (x0, y0), (x1, y1), 1, -1)
        suave = cv2.GaussianBlur(mascara.astype(np.float32), (0, 0), 6)[..., None]
        borroso = cv2.GaussianBlur(originales[k], (0, 0), an["difuminado_sigma"])
        final = (originales[k] * (1 - np.clip(suave * 1.5, 0, 1)) + borroso * np.clip(suave * 1.5, 0, 1)).astype(np.uint8)

        w_out, h_out = guardar_webp(final, os.path.join(args.salida, "fotos", f"{k}.webp"), cfg["salida"]["ancho"], cfg["salida"]["calidad_webp"])
        guardar_webp(final, os.path.join(args.salida, "fotos", "mini", f"{k}.webp"), cfg["salida"]["ancho_mini"], cfg["salida"]["calidad_webp"])
        if k in mapas:
            guardar_mapa_cambio(mapas[k], os.path.join(args.salida, "fotos", "cambio", f"{k}.png"), w_out, h_out)

        fotos.append({
            "fecha": d.isoformat(),
            "hora": hora,
            "archivo_original": info["elegida"]["archivo"],
            "foto": f"fotos/{k}.webp",
            "mini": f"fotos/mini/{k}.webp",
            "mapa_cambio": f"fotos/cambio/{k}.png" if k in mapas else None,
            "ancho": w_out,
            "alto": h_out,
            "momento": "día" if q["brillo"] >= cfg["calidad"]["brillo_min"] else "noche",
            **q,
            "desplazamiento_px": desp,
            "angulo": "igual a la referencia" if desp <= cfg["angulo"]["desplazamiento_max_px"] else "revisar",
            "cambio_pct": cambio,
            "comparado_con": previo and dt.datetime.strptime(previo, "%Y%m%d").date().isoformat(),
            "dias_desde_anterior": dias_desde,
            "actividad": nivel_actividad(cambio, cfg["actividad"]["niveles"]) if cambio is not None else "primer día",
            "comparacion_confiable": not avisos,
            "avisos": avisos,
            "zona_difuminada_pct": round(float(mascara.mean()) * 100, 1),
        })
        previo = k

    # --- fotos descartadas: se miden igual para mostrar por qué se descartaron ---
    descartadas = []
    for k, info in drive["dias"].items():
        for desc in info.get("descartadas", []):
            img = cv2.imread(os.path.join(args.originales, desc["archivo"]))
            q = calidad_foto(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cfg["calidad"], nitidez_mediana)
            descartadas.append({"fecha": dt.datetime.strptime(k, "%Y%m%d").date().isoformat(),
                                "archivo_original": desc["archivo"], "motivo": desc["motivo"], **q})

    # --- días del calendario (con y sin fotos) ---
    por_fecha = {f["fecha"]: f for f in fotos}
    dias = []
    for d in calendario:
        k = d.strftime("%Y%m%d")
        info = drive["dias"].get(k)
        f = por_fecha.get(d.isoformat())
        dias.append({
            "fecha": d.isoformat(),
            "dia_semana": DIAS_SEMANA[d.weekday()],
            "fin_de_semana": d.weekday() >= 5,
            "estado": "con foto" if f else "sin fotos",
            "fotos_tomadas": info["fotos_tomadas"] if info else 0,
            "primera_hora": info["primera_hora"] if info else None,
            "ultima_hora": info["ultima_hora"] if info else None,
            "incompleto": bool(info) and info["fotos_tomadas"] < cfg["dia_incompleto"]["fotos_min"],
            "actividad": f["actividad"] if f else "sin fotos",
            "cambio_pct": f["cambio_pct"] if f else None,
            "calidad": f["calidad"] if f else None,
            "comparacion_confiable": f["comparacion_confiable"] if f else None,
        })

    traza = {
        "fuente": cfg["fuente"],
        "traza": cfg["traza"],
        "dias_calendario": len(calendario),
        "dias_con_foto": len(fotos),
        "dias_sin_fotos": len(calendario) - len(fotos),
        "referencia": dt.datetime.strptime(cfg["referencia"], "%Y%m%d").date().isoformat(),
        "umbrales": {"calidad": cfg["calidad"], "angulo": cfg["angulo"], "actividad": cfg["actividad"],
                     "dia_incompleto": cfg["dia_incompleto"], "comparacion_confiable": cfg["comparacion_confiable"]},
        "descartadas": descartadas,
        "generado": dt.date.today().isoformat(),
    }
    escribir_json(os.path.join(args.salida, "data", "fotos.json"), fotos)
    escribir_json(os.path.join(args.salida, "data", "dias.json"), dias)
    escribir_json(os.path.join(args.salida, "data", "traza.json"), traza)
    print(f"{len(fotos)} fotos procesadas; {len(dias)} días; {len(descartadas)} descartadas")


if __name__ == "__main__":
    main()
