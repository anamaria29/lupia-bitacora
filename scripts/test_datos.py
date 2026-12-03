"""Pruebas de los datos generados. Uso: python3 -m pytest scripts/test_datos.py"""
import datetime as dt
import json
import math
import os

from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(AQUI), "src")


def cargar(nombre):
    with open(os.path.join(SRC, "data", nombre), encoding="utf-8") as f:
        return json.load(f)


CFG = json.load(open(os.path.join(AQUI, "config.json"), encoding="utf-8"))
ENTRADA = json.load(open(os.path.join(AQUI, "entrada", "drive_dias.json"), encoding="utf-8"))
FOTOS = cargar("fotos.json")
DIAS = cargar("dias.json")
TRAZA = cargar("traza.json")


def test_calendario_completo_y_ordenado():
    ini = dt.date.fromisoformat(CFG["traza"]["inicio"])
    fin = dt.date.fromisoformat(CFG["traza"]["fin"])
    esperado = [(ini + dt.timedelta(days=i)).isoformat() for i in range((fin - ini).days + 1)]
    assert [d["fecha"] for d in DIAS] == esperado


def test_dias_con_y_sin_fotos_coinciden_con_drive():
    con = {d["fecha"].replace("-", "") for d in DIAS if d["estado"] == "con foto"}
    assert con == set(ENTRADA["dias"])
    assert len(FOTOS) == len(con) == TRAZA["dias_con_foto"]
    for d in DIAS:
        if d["estado"] == "sin fotos":
            assert d["fotos_tomadas"] == 0 and d["actividad"] == "sin fotos"


def test_archivos_de_imagen_existen_y_miden_bien():
    for f in FOTOS:
        img = Image.open(os.path.join(SRC, f["foto"]))
        assert img.size == (CFG["salida"]["ancho"], f["alto"])
        assert os.path.exists(os.path.join(SRC, f["mini"]))
        if f["cambio_pct"] is not None:
            assert os.path.exists(os.path.join(SRC, f["mapa_cambio"]))


def test_no_se_publican_originales():
    for raiz, _, archivos in os.walk(SRC):
        for a in archivos:
            assert not a.lower().endswith((".jpg", ".jpeg")), f"original en src: {a}"


def test_valores_en_rango_y_sin_nan():
    niveles = {n["nombre"] for n in CFG["actividad"]["niveles"]} | {"primer día"}
    for i, f in enumerate(FOTOS):
        for k, v in f.items():
            if isinstance(v, float):
                assert not math.isnan(v), (f["fecha"], k)
        assert f["calidad"] in {"buena", "regular", "mala"}
        assert f["actividad"] in niveles
        assert 0 <= f["brillo"] <= 100 and 0 <= f["contraste"] <= 100
        assert f["desplazamiento_px"] <= CFG["angulo"]["desplazamiento_max_px"], f["fecha"]
        if i == 0:
            assert f["cambio_pct"] is None
        else:
            assert 0 <= f["cambio_pct"] <= 100
            assert f["comparado_con"] == FOTOS[i - 1]["fecha"]


def test_fotos_descartadas_son_malas():
    assert TRAZA["descartadas"], "debe registrarse la foto descartada"
    for d in TRAZA["descartadas"]:
        assert d["calidad"] == "mala"


def test_foto_elegida_es_la_mas_cercana_a_la_hora_objetivo_salvo_descartes():
    objetivo = CFG["traza"]["hora_objetivo"]
    obj_min = int(objetivo[:2]) * 60 + int(objetivo[3:])
    for f in FOTOS:
        minutos = int(f["hora"][:2]) * 60 + int(f["hora"][3:])
        hay_descarte = any(d["fecha"] == f["fecha"] for d in TRAZA["descartadas"])
        if not hay_descarte:
            assert abs(minutos - obj_min) <= 6 * 60, f["fecha"]
