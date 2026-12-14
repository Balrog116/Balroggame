# Hlubiny – prompty pro obrázky (vrstvy)

Jeden dungeon **Hlubiny** se dvěma režimy, které si hráč vybere u vstupu:
- **Útěk z hlubin** (survivor-like): Balrog běží vzhůru zatopenými a hořícími jeskyněmi doprava, hordy skřetů
  ho dohánějí, každou minutu volba vylepšení. Pohled z boku jako Erebor/Angmar → vrstvy se opakují **vodorovně**.
- **Pád do hlubin** (nekonečný pád): Balrog padá svislou šachtou, uhýbá římsám a krápníkům, chytá žhavé uhlíky.
  Pohled z boku, svět jede **nahoru** → vrstvy se opakují **svisle**.

## Technické požadavky (platí pro všechny obrázky)
- Formát: PNG nebo WebP; po dodání je převedu na WebP (cíl do ~300 kB na vrstvu).
- **Vodorovné vrstvy (Útěk)**: poměr **3 : 1** (např. 2172 × 724, jako vrstvy Ereboru), levý a pravý okraj musí
  navazovat (tileable / seamless horizontally) – engine je skládá vedle sebe, každou druhou zrcadlově.
- **Svislé vrstvy (Pád)**: poměr **1 : 2** (např. 1024 × 2048), horní a dolní okraj navazují (seamless vertically).
- **Průhledné pozadí** u všeho kromě nejzadnější vrstvy. Když generátor průhlednost neumí: objekt na **čistě
  černém** (#000000) pozadí, bez stínu na pozadí – černou vyříznu.
- Osvětlení zleva-zdola od ohně (oranžová) + studené modré odlesky shora, ať sedí k Balrogovi.
- Bez textu, bez postav (kromě nepřátel), bez rámečku, bez vodoznaku.

**Společný styl** (připojit na konec každého promptu):
> dark fantasy digital painting, ancient dwarven underworld, volumetric fire light, glowing embers, deep shadows,
> painterly detailed texture, cinematic, consistent palette of charcoal black, ember orange and cold steel blue,
> no text, no characters, no frame, no watermark

Složky: `obrazky/Hlubiny/spolecne/`, `obrazky/Hlubiny/utek/`, `obrazky/Hlubiny/pad/`, `obrazky/Hlubiny/nepratele/`.

---

## 0. Společné (výběr režimu)

**vstup.webp** – karta levelu a obrazovka výběru (16 : 9, 1920 × 1080, neprůhledné)
> A colossal dark cavern split in two paths: on the left a narrow burning stairway climbing up through collapsing
> tunnels towards a faint distant light, on the right a bottomless vertical shaft plunging into glowing red darkness,
> between them a broken stone bridge with ancient carved dwarven runes, smoke and floating embers, epic scale, wide shot
> + společný styl

**ikona_utek.webp / ikona_pad.webp** – tlačítka režimů (1 : 1, 512 × 512, průhledné)
> (útěk) A carved stone medallion with a flaming arrow pointing upwards through cracked rock, glowing orange runes,
> isolated object on transparent background + společný styl
> (pád) A carved stone medallion with a spiral vortex falling into a red glowing abyss, cold blue rim light,
> isolated object on transparent background + společný styl

---

## 1. Útěk z hlubin (vodorovné vrstvy, 3 : 1, seamless horizontally)

Pořadí odzadu dopředu = rychlost parallaxy (posun při pohybu kamery):

**u1_hlubina.webp** – nejzadnější, neprůhledná (posun 0,2×)
> Seamless horizontal panorama of an immense underground abyss seen from inside, distant cliffs fading into darkness,
> faint lava rivers far below glowing red, huge broken dwarven pillars in the far distance, haze and ash in the air,
> very low contrast, dark, wide 3:1 + společný styl

**u2_skaly.webp** – vzdálené skalní stěny a mosty (průhledné, posun 0,45×)
> Seamless horizontal strip of distant jagged cave walls with ruined stone archways and collapsed bridges hanging
> over the abyss, silhouettes slightly lit by fire from below, transparent background above and below, 3:1
> + společný styl

**u3_jeskyne.webp** – bližší jeskyně: krápníky shora, sloupy (průhledné, posun 0,7×)
> Seamless horizontal strip of a cave interior middle layer: heavy stalactites hanging from the top edge, thick rock
> columns, chains and ruined dwarven scaffolding, glowing cracks with lava, open transparent middle so the action
> stays visible, 3:1 + společný styl

**u4_podlaha.webp** – zem, po které se běží (průhledná nahoře, posun 1×; horní hrana = čára chůze)
> Seamless horizontal ground strip seen from the side: cracked basalt floor with scattered bones, broken weapons,
> glowing ember cracks and small lava pools, flat walkable top edge, rocky underside, transparent sky above, 3:1
> + společný styl

**u5_popredi.webp** – siluety v popředí (průhledné, posun 1,3×; jen u okrajů, nesmí zakrýt střed)
> Seamless horizontal foreground strip of very dark out-of-focus rock silhouettes and stalagmites at the bottom
> edge, a few hanging roots and chains at the top edge, almost black with thin orange rim light, empty transparent
> center, 3:1 + společný styl

**Překážky a plošiny (jednotlivé objekty, průhledné, pohled z boku):**
- **p_rimsa.webp** (2 : 1) – *A floating broken rock ledge platform with a flat walkable top, crumbling underside,
  glowing cracks, side view, isolated on transparent background* + styl
- **p_most.webp** (4 : 1) – *A short broken dwarven stone bridge segment with carved railing, flat walkable top,
  side view, isolated on transparent background* + styl
- **p_balvan.webp** (1 : 1) – *A large round cracked boulder with glowing lava veins, side view, isolated on
  transparent background* + styl (valí se / blokuje cestu)
- **p_lava.webp** (3 : 1, seamless) – *Seamless horizontal strip of a bubbling lava pool surface, bright orange
  glow, side view, transparent above* + styl (nebezpečná zóna)
- **p_mriz.webp** (1 : 2) – *A heavy iron portcullis gate with spikes, half raised, rusted, side view, isolated on
  transparent background* + styl (brána mezi úseky)
- **p_truhla.webp** (1 : 1) – *An ancient dwarven iron-bound chest with glowing runes, slightly open with golden
  light, isolated on transparent background* + styl (odměna / volba vylepšení)

---

## 2. Pád do hlubin (svislé vrstvy, 1 : 2, seamless vertically)

Svět jede zdola nahoru; čím blíž, tím rychleji.

**d1_sachta.webp** – nejzadnější, neprůhledná (posun 0,25×)
> Seamless vertical texture of a bottomless shaft seen from inside, far rock walls disappearing into red glowing
> depth, mist and ash, faint light from far below, very dark and low contrast, tall 1:2 + společný styl

**d2_steny.webp** – boční stěny šachty (průhledné uprostřed, posun 0,6×)
> Seamless vertical strip of rough shaft walls on the left and right edges, ancient dwarven carvings, broken
> stairs spiraling down, hanging chains, empty transparent center third, tall 1:2 + společný styl

**d3_koreny.webp** – bližší detaily (průhledné, posun 0,9×)
> Seamless vertical strip of hanging roots, chains, cobwebs and small rocks attached to the left and right edges,
> glowing ember particles, transparent center, tall 1:2 + společný styl

**d4_popredi.webp** – mlha a jiskry před vším (průhledné, posun 1,4×; jemné, nesmí rušit)
> Seamless vertical overlay of thin drifting smoke and scattered glowing sparks, very subtle, mostly transparent,
> tall 1:2 + společný styl

**Překážky (průhledné objekty):**
- **o_rimsa_l.webp / o_rimsa_r.webp** (3 : 1) – *A jagged rock ledge jutting out from the left (right) wall of a
  vertical shaft, sharp edge, glowing cracks, isolated on transparent background* + styl
- **o_krapnik.webp** (1 : 3) – *A long sharp stalactite hanging down, cracked with lava glow at the tip, isolated on
  transparent background* + styl
- **o_retez.webp** (1 : 4) – *A long heavy iron chain with a broken hook hanging vertically, isolated on transparent
  background* + styl
- **o_trosky.webp** (2 : 1) – *A falling chunk of a broken stone bridge with carved railing, tilted, dust trailing,
  isolated on transparent background* + styl
- **o_pavuciny.webp** (2 : 1) – *A thick dark web stretched across a gap, glistening, slows down whatever falls
  through it, isolated on transparent background* + styl
- **o_uhlik.webp** (1 : 1, malý, 256 × 256) – *A single glowing ember crystal, bright orange core, soft glow,
  isolated on transparent background* + styl (sbírá se za body)
- **o_dno.webp** (16 : 9) – *The bottom of the abyss: a vast lake of fire with a huge ancient stone face carved into
  the rock, seen from above while falling* + styl (konec / boss na dně)

---

## 3. Nepřátelé navíc (volitelné; jinak se použijí skřeti a trollové z Morie)
Pohled z boku, postava **čelem doleva**, průhledné pozadí, celá postava, 1 : 1 (1024 × 1024):
- **jeskynni_skret.webp** – *A pale cave goblin with oversized ears, ragged leather, rusty curved blade, crouched
  running pose* + styl
- **netopyr.webp** – *A giant cave bat with torn leathery wings spread, glowing red eyes, flying pose* + styl (Pád)
- **lavovy_cerv.webp** – *A huge lava worm emerging from the ground, rocky armored segments, glowing mouth* + styl
  (boss Útěku)

## Po dodání
Obrázky stačí nahrát do složek výše (názvy podle tohoto souboru). Ořez, průhlednost, převod na WebP a zapojení
do enginu (`js/hlubiny/` ze šablony `js/erebor/level-sablona.js`) udělám já.
