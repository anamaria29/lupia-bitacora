"""Resume el listado de Drive (una entrada por foto) en un archivo por día.

Entrada: listado completo de Drive {AAAAMMDD: [{id, title, size}]} y la selección
         {seleccion: {AAAAMMDD: {...}}, descartadas: {AAAAMMDD: {...}}}.
Salida:  scripts/entrada/drive_dias.json

Uso: python3 scripts/preparar_entrada.py LISTADO.json SELECCION.json
"""
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))


def hora(titulo):
    t = titulo[9:15]
    return f"{t[:2]}:{t[2:4]}"


def main(listado_ruta, seleccion_ruta):
    listado = json.load(open(listado_ruta, encoding="utf-8"))
    sel = json.load(open(seleccion_ruta, encoding="utf-8"))
    cfg = json.load(open(os.path.join(AQUI, "config.json"), encoding="utf-8"))
    ini = cfg["traza"]["inicio"].replace("-", "")
    fin = cfg["traza"]["fin"].replace("-", "")
    dias = {}
    for k, fotos in sorted(listado.items()):
        if not (ini <= k <= fin) or k not in sel["seleccion"]:
            continue
        titulos = sorted(f["title"] for f in fotos)
        e = sel["seleccion"][k]
        dias[k] = {
            "fotos_tomadas": len(titulos),
            "primera_hora": hora(titulos[0]),
            "ultima_hora": hora(titulos[-1]),
            "elegida": {"archivo": e["title"]},
            "descartadas": [],
        }
    for k, d in sel.get("descartadas", {}).items():
        dias[k]["descartadas"].append({"archivo": d["title"], "motivo": d["motivo"]})
    salida = os.path.join(AQUI, "entrada", "drive_dias.json")
    os.makedirs(os.path.dirname(salida), exist_ok=True)
    json.dump({"dias": dias}, open(salida, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(dias), "días")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
