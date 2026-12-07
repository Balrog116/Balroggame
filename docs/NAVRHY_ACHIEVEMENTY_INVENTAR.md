# Návrhy: achievementy, doplnění Inventáře, úroveň postavy a staty

Stav: **jen návrh (7. 12. 2026), nic z toho se zatím neprogramuje.** Uživatel vybere, co se udělá.

---

## 1. Achievementy

### Kde by byly
- **Nová obrazovka „Úspěchy“** v menu Hra (mezi Inventářem a Žebříčky): mřížka karet po hrách
  (Moria · Khazad-dûm · Erebor · Stíny Středozemě · Obecné), splněné barevně, nesplněné šedě s ukazatelem
  postupu (např. 312 / 1000).
- **Vyskakovací oznámení ve hře** při splnění (pruh nahoře ohnivým písmem, zvuk `combo_vyssi`), ve městě
  stejným stylem jako oznámení o útoku.
- **Odměny:** tokeny (malé), u těžkých i **odznak u jména** vlevo nahoře / v žebříčku nebo **barva ohně** do
  Inventáře. Ukládání na server (tabulka `uspechy`: nick, id, kdy), ověřované jako skóre.

### Moria
| Achievement | Podmínka |
|---|---|
| První krev | Zabij prvního skřeta |
| Skřetí metla | 1 000 zabitých skřetů celkem |
| Lovec trollů | 100 zabitých trollů |
| Combo ×10 | Dosáhni násobku ×10 |
| Neprůstřelný | Dohraj vlnu bez zranění |
| Nepůjdeš dál! | Poraz Gandalfa |
| Bez štítu | Poraz Gandalfa a ani jednou netrefíš jeho štít |
| Na poslední život | Poraz Gandalfa s posledním životem |
| Nekonečná noc | Přežij 10 minut v nekonečném boji |

### Khazad-dûm
| Achievement | Podmínka |
|---|---|
| Probuzení | Dokonči první vlnu |
| Král pod horou padl | Poraz Durina |
| Štítonoš | Zabij 50 trpaslíků se štítem |
| Pád z věže | Zabij 10 trpaslíků jedním dopadem z věže |
| Vozíky smrti | Zabij 20 trpaslíků výbuchem vozíku |
| Strážce mithrilu | Ubraň všechna ložiska mithrilu |
| Bratrstvo plamene | Vyhraj Khazad-dûm ve více hráčích |

### Erebor
| Achievement | Podmínka |
|---|---|
| Drakobijce | Poraz draka |
| Bez škrábnutí | Poraz draka bez ztráty života |
| Rychlý jako stín | Poraz draka do X minut |

### Stíny Středozemě
| Achievement | Podmínka |
|---|---|
| Obnovitel | Obnov všechny budovy z trosek |
| Pán Morie | Všechny budovy na úrovni 10 (33 000 bodů) |
| Armáda temnoty | Měj doma 1 000 jednotek |
| Plenitel | 50 vítězných výprav |
| Obchodník | Vyměň na Tržišti 10 000 surovin |
| Runový mistr | Všechny enchanty na maximum |
| Dobyvatel | Ovládni všech 9 říší |

### Obecné / sběratelské
| Achievement | Podmínka |
|---|---|
| Sběratel prstenů | Získej Naryu i Durinův prsten |
| Štěstěna | Najdi vzácný drop (bič nebo křídla) |
| Pokladník | Získej celkem 100 000 tokenů |
| Plně vylepšený | Všechna vylepšení v Inventáři na maximum |
| Věrný Balrog | Hraj 7 dní za sebou |

---

## 2. Doplnění Inventáře (volná políčka)

Dnes: 3 trvalá vylepšení vlevo (2 volná místa), 4 schopnosti dole (5. místo volné), slot na prsten,
mřížka 6 × 4 (prsteny + dropy).

### Volná místa vlevo (trvalá vylepšení)
- **Obrana / Kůže z lávy** – každý stupeň snižuje šanci, že zásah ubere život (nebo ±% kratší nesmrtelnost),
  případně „blok“ jednoho zásahu za vlnu.
- **Žár / Poškození** – víc poškození bossům (Gandalf, Durin, drak) a víc bodů za zabití.
- (alternativa) **Magnetismus** – větší dosah sbírání dropů a tokenů.

### 5. místo schopností dole
- **Řev (nová aktivní schopnost)** – omráčí nepřátele v okolí na 1,5 s, delší pauza. Hodí se do všech tří her.
- (alternativa) **Ohnivý déšť** – pár dopadů ohně na náhodná místa.

### Mřížka předmětů
- **Typy předmětů se sloty**: Bič, Křídla (už jsou), nově **Roh** (silnější řev), **Koruna** (víc tokenů),
  **Amulet** (+1 život v jedné hře). Každý typ má svůj slot – nasadit jde jeden od každého.
- **Vzácnosti** jako barvy rámečku: běžný / vzácný / epický / legendární (prsteny = legendární).
- **Enchant předmětů** obrázkem svitku: svitek z Morie/Khazad-dûmu (nebo za mithril z města)
  přidá předmětu jednu runu (+5 %).
- **Barvy ohně a stopy** (kosmetika) za achievementy – použít stejný přebarvovací filtr jako u prstenů.

### Obchod v Inventáři
- Vedle trvalých nákupů za tokeny přidat **„Denní nabídka“**: 3 náhodné položky (kosmetika, svitky,
  jednorázový bonus do příští hry), obnova každých 24 h – důvod se do Inventáře vracet.

---

## 3. Úroveň postavy → staty (poškození, životy, obrana)

Dnes se úroveň počítá z XP (všechny získané tokeny) a nic nedělá. Návrh:

| Stat | Vzorec (návrh) | Úroveň 1 → 10 → 20 |
|---|---|---|
| **Životy** | +1 život na úrovni 5, 10, 15, 20 | 3 → 5 → 7 |
| **Poškození** | +3 % za úroveň (oheň, bič, dopad; bossové ztrácí víc HP) | 0 % → +27 % → +57 % |
| **Obrana** | 1 % za úroveň šance, že zásah nic neubere (max 25 %) | 0 % → 9 % → 19 % |

- Zobrazit v plaketách pod postavou v Inventáři (dnes: Úroveň, Max. životů, Přebíjení → přidat Poškození,
  Obrana), při novém levelu oznámení „Úroveň 6! +3 % poškození“.
- **Body talentů (alternativa):** každá úroveň dá 1 bod, hráč si ho sám vloží do Poškození / Životů /
  Obrany (políčka vlevo). Víc volby, ale složitější UI.
- **Vyvážení:** staty z úrovně jen do akčních her (Moria, Khazad-dûm, Erebor), ne do žebříčků s tím, že
  se dá přidat samostatný „čistý“ žebříček bez bonusů, pokud by to bylo nefér.

**Doporučení:** pevný vzorec z tabulky (jednoduchý, hned čitelný) + Obrana a Poškození jako 2 volná políčka
vlevo k dokoupení za tokeny navíc.
