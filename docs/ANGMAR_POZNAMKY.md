# Angmar – poznámky (zatím jen nápady, neimplementováno)

## Co už máme
- Mapa: 3 panoramata v `obrazky/Angmar/` (2172×724):
  1. povrch – zřícená pevnost, černé pruhy nahoře/dole (letterbox),
  2. ledová jeskyně o více patrech (schody, mosty, vodopády),
  3. hlubší ledová propast.
  Na obrázcích jsou vidět ohniště/mísy s ohněm.
- Angmar existuje ve městě (`js/mesto/kraje.js`, `mista.js`, `mapa-sveta.js`) a v žebříčku
  jako placeholder v `BLOCS` (`js/ucet/ucet.js`).

## Hlavní myšlenka: oheň vs. led
- Balrog v mraze chladne (zpomalení / ztráta ohně), ohniště ho dobíjejí a zahřívají.
- Ledové plochy zpomalují, oheň led taje.

## Nepřátelé
- ledoví vlci,
- Rhudaurští horalé s kušemi a oštěpy na horních patrech,
- mohylové přízraky (zmrazují Balroga),
- ledoví trollové (ledový krunýř se musí nejdřív roztavit ohněm),
- Nazgûl na zmrzlém okřídleném tvoru (střemhlavý útok, minibos),
- boss Čaroděj z Angmaru (morgulská čepel zpomaluje/děsí; fáze mráz/žár).

## Struktura
- 3 dějství = 3 obrázky.
- Engine jako Erebor (boční pohled, bič/oheň/skok, plošiny) + vlny nepřátel + boss.
- Odemkne se po zabití draka.
- Odměna: např. prsten / koruna Čaroděje z Angmaru.

## Otevřené otázky
- Styl: Moria-like vs. Erebor-like vs. kombinace (doporučená kombinace).
- Dodá se vlastní grafika nepřátel / vrstvy?
- Je nápad se zimou a ohništi OK?
