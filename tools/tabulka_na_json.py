#!/usr/bin/env python3
"""Prevede tabulka/hodnoty.csv + tabulka/obchod.csv na hodnoty.json, ze ktereho cte hra.
Pouziti:  python3 tools/tabulka_na_json.py   (z korene repozitare)"""
import csv, json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def cti(n):
    with open(os.path.join(R, 'tabulka', n), encoding='utf-8-sig', newline='') as f:
        return list(csv.reader(f))[1:]
def cis(x): return float(str(x).replace(',', '.').strip())
H = {(r[0], r[1], r[2]): (cis(r[3]), cis(r[4])) for r in cti('hodnoty.csv')}
def v(a, b, hra):
    return H[(a, b, hra)]
def par(a, b, hra): x = v(a, b, hra); return [x[0], x[1]]
def one(a, b, hra): return v(a, b, hra)[0]
J = {
 'fr': par('Oheň', 'Dosah', 'Moria'), 'fw': par('Oheň', 'Šířka na konci plamene', 'Moria'),
 'khB': par('Oheň', 'Dosah vzadu na mapě', 'Khazad-dûm'), 'khF': par('Oheň', 'Dosah vepředu na mapě', 'Khazad-dûm'),
 'coop': one('Oheň', 'Dosah při více hráčích', 'Moria'), 'khDur': one('Oheň', 'Doba hoření', 'Khazad-dûm'),
 'fireCd': par('Oheň', 'Dobíjení', 'obě'),
 'rf': [one('Oheň', 'Zkrácení dobíjení za zabitého skřeta', 'Moria'), one('Oheň', 'Zkrácení dobíjení za zabitého trolla', 'Moria'), one('Oheň', 'Zkrácení dobíjení za zabitého skuruta', 'Moria')],
 'missCd': one('Oheň', 'Dobíjení, když oheň nic netrefí', 'obě'),
 'khWhipRef': one('Oheň', 'Zkrácení dobíjení za trpaslíka zabitého bičem', 'Khazad-dûm'),
 'dashCd': par('Skok', 'Dobíjení', 'obě'),
 'whipM': par('Bič', 'Dobíjení', 'Moria'), 'whipDurM': one('Bič', 'Doba trvání', 'Moria'),
 'whipK': par('Bič', 'Dobíjení', 'Khazad-dûm'), 'whipDurK': one('Bič', 'Doba trvání', 'Khazad-dûm'),
 'shrCd': par('Zmenšení', 'Dobíjení', 'obě'), 'shrDur': one('Zmenšení', 'Doba trvání', 'obě'),
 'shrSize': par('Zmenšení', 'Velikost Balroga', 'obě'),
 'cdm': one('Obecné', 'Zkrácení přebíjecích dob za stupeň', 'obě'),
 'speed': one('Obecné', 'Zrychlení pohybu Balroga za stupeň', 'obě'),
}
ID = {'Extra život': 'zivot', 'Rychlost': 'rychlost', 'Zkrácení přebíjecích dob': 'ohen', 'Oheň (dosah a šířka)': 'dosah', 'Prasknutí bičem': 'bic', 'Skok': 'dash', 'Zmenšení': 'mensi'}
P = {}
for r in cti('obchod.csv'):
    P.setdefault(ID[r[0]], {})[int(cis(r[1]))] = int(cis(r[2]))
J['prices'] = {k: [d[i] for i in sorted(d)] for k, d in P.items()}
with open(os.path.join(R, 'hodnoty.json'), 'w', encoding='utf-8') as f:
    json.dump(J, f, ensure_ascii=False, indent=1)
print('hodnoty.json hotovo')
