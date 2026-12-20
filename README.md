# Rýchly počtár V4

## Spustenie
1. Nainštaluj Node.js 22 LTS.
2. Rozbaľ ZIP a otvor priečinok `rychly-pocitar-v3` vo VS Code.
3. V termináli spusti `npm install`.
4. Spusti `npm start`.
5. Otvor `http://localhost:3000`.

## Zmeny vo V4
- Opravený timeout: po vypršaní času sa príklad uzavrie s 0 bodmi a hra automaticky pokračuje. Obrazovka dokončeného levelu sa zobrazí aj v prípade pomalšieho pripojenia k databáze.
- Príklady sa v rámci jedného levelu neopakujú.
- Počas hry je dostupné tlačidlo Domov.
- Rozpracovaná hra sa priebežne ukladá do lokálneho prehliadača. Po opätovnom otvorení stránky sa zobrazí tlačidlo Pokračovať.
- Rozpracovaná hra sa nezapočíta do globálneho rebríčka. Ten sa aktualizuje až po dokončení všetkých 10 levelov.
- Po prihlásení si možno vybrať ľubovoľný level.
- Pri výbere levelu sa zobrazuje osobný rekord pre daný level. Najvyššie skóre sa ukladá samostatne pre každý level.
- Každý level má 5 príkladov; každý začína na 1 000 bodoch a stráca 1 bod za 15 ms (15 sekúnd na príklad).

## Obtiažnosť levelov
1. Sčítanie dvoch jednociferných čísel.
2. Odčítanie dvoch jednociferných čísel.
3. Sčítanie a odčítanie dvojciferných čísel do 50.
4. Násobenie čísel do 10.
5. Delenie celých čísel do 100 (bez zvyšku).
6. Sčítanie a odčítanie desatinných čísel s jedným desatinným miestom.
7. Predchádzajúce typy príkladov so zátvorkami.
8. Príklady s kladnými aj zápornými číslami.
9. Druhé mocniny a druhé odmocniny čísel do 10 (odmocniny sú z úplných štvorcov).
10. Mix všetkých predchádzajúcich typov.

## Poznámka k ukladaniu
Rozpracovaný priebeh sa ukladá v `localStorage` daného prehliadača a zariadenia. Ak vymažeš údaje stránky alebo použiješ iný prehliadač/zariadenie, možnosť pokračovať sa nemusí zachovať. Prezývky sú jedinečné, ale táto školská verzia nepoužíva heslá; na verejné nasadenie treba doplniť autentifikáciu.
