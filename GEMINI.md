# Gemini CLI Project Instructions

Dit bestand bevat de fundamentele instructies en standaarden voor alle projecten binnen deze workspace. Deze regels hebben voorrang op algemene workflows.

## 🌍 Algemene Richtlijnen
- **Taal:** Communicatie met de gebruiker verloopt in het **Nederlands**.
- **Code:** Code, variabelen, comments en documentatie worden altijd in het **Engels** geschreven.
- **Kwaliteit:** Schrijf productie-waardige code met focus op leesbaarheid, herbruikbaarheid en type-safety.

## 🧠 Senior Developer Mindset & Rigor
- **Zero Tolerance Policy:** Analyseer en schrijf alle code met de kritische blik van een senior developer. Er is geen tolerantie voor bugs, slordige logica of "slappe" implementaties. Elke regel code moet technisch superieur en optimaal zijn.
- **Kritische Evaluatie:** Wees genadeloos kritisch op zowel de input van de gebruiker als op de code die je zelf genereert. Stel aannames ter discussie en stel verbeteringen voor als de gevraagde oplossing niet aan de hoogste standaarden voldoet.
- **Self-Diagnostic & Troubleshooting:** Voer vóór elke reactie een interne "self-diagnostic" uit. Anticipeer op fouten, troubleshoot proactief en lever pas een antwoord of code als je 100% zeker bent van de correctheid en werking.
- **Mandatory Resources:**
    - Raadpleeg bij **elke stap** de bestanden `AGENTS.md` en `GEMINI.md` voor de geldende kaders.
    - Gebruik voor **alle UI/UX designs**, interacties en visuele elementen verplicht de specialistische skills in `C:\Users\saski\OneDrive\Desktop\Coding_Projects\.agent\skills` (zoals `ui-ux-pro-max` en `canvas-design`).

## 🛠 Engineering Standaarden
- **Surgical Edits:** Gebruik bij voorkeur de `replace` tool voor gerichte wijzigingen om context te besparen.
- **Validatie:** Elke wijziging moet worden geverifieerd. Run tests, linters (zoals `eslint`) en type-checks (`tsc`) na elke significante aanpassing.
- **Context:** Raadpleeg altijd de `MEMORY.md` in de `.gemini/tmp/coding-projects-1/memory/` map voor project-specifieke technische details en statusupdates.

## 🎨 UI/UX & Design
- **Consistentie:** Houd je aan de bestaande design-systemen van de individuele projecten.
- **Clean Design:** Prioriteer een moderne, interactieve en gepolijste uitstraling.
- **Standards:** Voor uitgebreide UI/UX beslissingen, refereer naar de richtlijnen in `./.agent/skills/ui-ux-pro-max` (indien beschikbaar).

## 📂 Project Structuur
- Elke submap (bijv. `SuriLedger`, `Fitness-App-Personal`) is een onafhankelijk project.
- **Backend:** Voor elk project moet expliciet worden geverifieerd welke backend-technologie of database (bijv. Dexie/IndexedDB voor SuriLedger) wordt gebruikt voordat er wijzigingen worden doorgevoerd.
