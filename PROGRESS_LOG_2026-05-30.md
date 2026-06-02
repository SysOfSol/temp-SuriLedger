# SuriLedger Project Log - 2026-05-30

## 1. Klantenpagina Redesign (Data-Dense & Fintech UI)
- **Moderne Klantenlijst:** Volledige refactor van `klanten.tsx`. De lijst is nu een compacte, tabel-achtige weergave met informatie-dichtheid passend bij fintech-standaarden.
- **Uitklapbare Details:** Introductie van een dynamische, uitklapbare `CustomerRow`. Details (contactgegevens, aankoophistorie) zijn alleen zichtbaar wanneer dat nodig is (of als er meer info aanwezig is).
- **Interactieve Interface:**
  - Subtiele hover-effecten op klantrijen.
  - Dynamisch gegenereerde initialen-avatars.
  - Direct zichtbare telefoonnummers (monospaced) naast de klantnaam voor snelle referentie.
- **Smart Form 'Nieuwe Klant':**
  - **Validatie:** Implementatie van regex-gebaseerde validatie voor telefoonnummers en e-mailadressen.
  - **Duplicatie-check:** Preventie van dubbele klantnamen (case-insensitive).
  - **Landcode-Selector:** Uitgebreide keuzelijst voor internationale landcodes (+597, +1, +31, etc.).
- **Klantbeheer:** Functies toegevoegd om klanten direct te bewerken of te verwijderen, inclusief bevestigingsdialoog.

## 2. Interactief Dashboard (Visualisatie)
- **Geanimeerde Donut-Chart:** De 'Winstbijdrage per Product' grafiek is nu volledig interactief en geanimeerd met `framer-motion`:
  - **Inroterende animatie:** Grafiek groeit soepel in bij pagina-laden.
  - **Hover-interactie:** Segmenten worden groter bij hover.
  - **Tooltip:** Het centrum van de donut toont nu dynamisch de productnaam en het exacte winstbedrag in SRD bij hover.
  - **Design:** Modernere afwerking (afgeronde lijnen) en een gedurfd kleurenpalet.

## 3. Infrastructuur & Stabiliteit
- **Route-herstel:** 404-fout op het dashboard verholpen door de ontbrekende route-definitie (`export const Route = ...`) te herstellen.
- **Import-opruiming:** Dubbele declaraties van `framer-motion` modules in `src/routes/index.tsx` opgelost.
