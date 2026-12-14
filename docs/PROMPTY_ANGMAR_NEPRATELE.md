# Angmar – prompty pro nepřátele

Angmar zatím kreslí nepřátele zástupnou grafikou z Morie (přebarvený skřet, troll, skurut). Hra si sama načte
soubory z `obrazky/Angmar/nepratele/` a zástupce nahradí (viz `README.txt` tamtéž, data v `js/angmar/data.js`).

## Technické požadavky (pro všechny)
- **Celá postava, pohled z boku, čelem DOLEVA** (hra ji pro chůzi doprava sama zrcadlí).
- **Průhledné pozadí** (PNG/WebP). Když generátor průhlednost neumí: čistě černé pozadí #000000 bez stínu – vyříznu.
- Čtverec **1024 × 1024**, postava stojí na spodním okraji (chodidla ~ 2 % nad spodkem), nahoře trochu místa.
- Bez textu, rámečku, vodoznaku, bez dalších postav a bez podlahy (jen malý stín pod nohama je v pořádku).
- Volitelně druhý obrázek **`<jméno>_utok.webp`** – stejná postava ve stejném měřítku v póze útoku
  (zatím ho hra nepoužívá, ale připravím střídání póz).

**Společný styl** (připojit na konec každého promptu):
> dark fantasy digital painting, frozen northern kingdom of Angmar, icy blue and pale cyan palette with dark steel
> and black, cold moonlight from above, faint frost particles, painterly detailed texture, full body, side view
> facing left, isolated on transparent background, no text, no frame, no watermark

---

## Nepřátelé, se kterými hra už počítá (názvy souborů musí sedět)

**skret.webp – skřet Angmaru** (základní, rychlý, slabý; výška ve hře 0,22 obrazovky)
> A lean hunched orc soldier of Angmar in layered fur and rusted black iron armor, frost on the shoulders, ragged
> blue-grey cloak, curved notched scimitar raised, small round shield, pale grey skin, glowing pale eyes, running
> crouched pose + společný styl

**troll.webp – ledový troll** (pomalý, silný, má ledový krunýř – oheň ho roztaví; výška 0,40)
> A massive hulking ice troll with thick grey-blue hide covered in plates of cracked ice armor, frost beard and
> icicles hanging from the arms, huge stone club wrapped in iron chains, heavy forward-leaning walking pose,
> breath steaming + společný styl

**vlk.webp – ledový vlk** (rychlý, kousne a zchladí; výška 0,16)
> A huge wild snow warg with thick white-grey matted fur crusted with ice, glowing ice-blue eyes, bared long fangs,
> frost breath, lean muscular body in a low lunging run + společný styl

**privid.webp – přízrak z mohyl** (pomalý, dotek silně zchladí; hra ho kreslí poloprůhledně; výška 0,30)
> A barrow-wight: a tall gaunt ghostly undead figure in tattered burial robes and an ancient rusted crown, skeletal
> hands with long fingers reaching forward, a faint cold blue glow inside, wisps of mist trailing from the robe
> instead of legs, floating pose + společný styl

**carodej.webp – Čaroděj z Angmaru (boss)** (výška 0,50; vyvolává skřety a ledová pole)
> The Witch-king of Angmar: a towering armored wraith in a long tattered black cloak, a spiked iron crown floating
> above an empty dark hood with two burning pale eyes, black plate gauntlets, one hand holding a long jagged sword
> wreathed in cold blue flame, the other raised casting frost magic, imposing stance + společný styl

---

## Návrhy nových nepřátel (až budou obrázky, doplním chování)

**lucistnik.webp – skřetí lučištník** (drží se vzadu a střílí ledové šípy; výška 0,22)
> An orc archer of Angmar in fur hood and dark iron scale mail, drawing a long black recurve bow with an arrow tipped
> with blue ice crystal, quiver on the back, kneeling shooting pose + společný styl

**stit.webp – štítonoš z Carn Dûmu** (zepředu ho bič nebere, je třeba ho přeskočit nebo oheň; výška 0,26)
> A heavy orc shield bearer of Carn Dûm behind a tall rectangular iron tower shield covered in frost and spikes,
> black helmet with a nose guard, short spear held over the shield, slow advancing pose + společný styl

**sneh_obr.webp – sněžný obr** (mini-boss: dupe = rázová vlna po zemi, hází ledové koule; výška 0,55)
> A colossal snow giant made of packed snow, ice and dark rock, long beard of icicles, bark-like skin, holding a
> boulder of ice above its head ready to throw, towering pose + společný styl

**krkavec.webp – mrazivý krkavec** (letí nad hlavou a střemhlav útočí; 1 : 1, ale postava menší, ~60 % plochy)
> A large black crow of the frozen north with frost-tipped feathers and glowing pale blue eyes, wings spread wide in
> a diving attack, sharp hooked beak open + společný styl

**ledovy_duch.webp – ledový duch** (prochází zdmi, objevuje se u Balroga, zmizí po zásahu ohněm; výška 0,28)
> A translucent ice spirit shaped like a slender hooded woman made of swirling snow and glowing frost crystals,
> long flowing hair of mist, hands forming a sharp ice spear, ethereal floating pose + společný styl

**nekromant.webp – Angmarský nekromant** (oživuje padlé skřety, dokud ho nezabiješ; výška 0,24)
> A gaunt human sorcerer of Angmar in black and dark blue robes embroidered with silver runes, bone staff topped with
> a glowing blue skull, frost creeping from his feet, chanting pose with one hand raised + společný styl

**mohylovy_rytir.webp – mohylový rytíř** (silný přízrak se zbraní; mezi vlnami jako strážce brány; výška 0,34)
> A dead knight risen from a barrow in an ancient corroded bronze armor covered with hoarfrost, tattered blue cloak,
> rusted longsword and broken kite shield, empty eye slits glowing cold blue, menacing walking pose + společný styl

---

## Efekty (volitelné, 512 × 512, průhledné)
- **sip_led.webp** – *a single arrow with an ice crystal tip trailing frost, horizontal, pointing left* + styl
- **ledova_koule.webp** – *a large spinning ball of packed ice and snow with frost trail* + styl
- **ledove_pole.webp** – *a circular frozen ground patch with sharp ice spikes bursting upward, top-down tilted view*
  + styl (nahradí modrou elipsu ledového pole bosse)

## Po dodání
Stačí nahrát do `obrazky/Angmar/nepratele/` pod názvy výše. Převod na WebP, ořez a zapojení udělám já
(u nových nepřátel i chování a statistiky v `js/angmar/data.js`).
