---
name: vydat
description: Vydá hotové změny hry Balrog hráčům – kontrola změn, eslint, bot, BUILD, commit a push. Jen na výslovný pokyn uživatele.
disable-model-invocation: true
---
# Vydání

Příkazy, formát BUILD, větev a pravidla commitu: `CLAUDE.md`, část **Pravidla**. Tady je jen pořadí a kdy se zastavit.

1. **Stav.** Stáhnout `main` (postup v `CLAUDE.md`), projít `git status` a celý `git diff`. Zastavit se a zeptat, když je mezi
   změnami PIN, klíč nebo heslo, `testy/vystup/`, `node_modules`, smazaný soubor nebo cokoli, co k úpravě nepatří.
2. **Databáze.** Když se změnilo něco v `supabase/` nebo klient volá novou RPC, ověřit čtením, že to na serveru už je.
   Když není, nevydávat a přejít na skill `zmena-databaze`.
3. **Kontroly.** Eslint a scénáře bota, kterých se změna týká (názvy: klíče `SCENARE` v `testy/bot/bot.mjs`).
   - Každý scénář samostatně a na pozadí, nejvýš tři najednou: jednotlivé scénáře můžou trvat i přes deset minut.
   - Změna společného kódu (`js/zaklad/`, `js/balrog/`, engine) = všechny levely. Změna vzhledu na telefonu = navíc `--vyska`.
   - Porovnání se základem jen proti základu z kódu před změnou. Když chybí, udělat ho z kopie `HEAD` mimo repozitář.
   - Snímky změněných obrazovek si prohlédnout, nespoléhat jen na „✓“.
4. **Zastavit se** při chybě, pádu nebo nečekaném rozdílu snímků: nic nevydat a uživateli ukázat, co se stalo.
   Test se kvůli vydání nevypíná ani neupravuje.
5. **Vydat.** BUILD, commit, push podle `CLAUDE.md`. Když push odmítne, stáhnout `main` a zkontrolovat, že BUILD
   pokračuje v řadě; nikdy `--force`.
6. **Zpráva** česky: číslo BUILD, co hráč uvidí, co bylo ověřeno a co ne (např. vzhled HTML oken, skutečný telefon).
