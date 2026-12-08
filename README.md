# Espai Nuda: reserves i finances

Eina per gestionar les sales d'Espai Nuda (Carrer París 162) i portar-ne les finances.

## Dues maneres de funcionar

- **Mode real.** Funciona quan [`js/supabase-config.js`](js/supabase-config.js) té les dades de connexió.
  - Cadascú entra amb el seu correu i contrasenya.
  - Tot es desa a una base de dades compartida (Supabase).
  - Tu ho veus tot. Les professionals només veuen el calendari i les seves reserves.
  - Per posar-ho en marxa, segueix [`supabase/README.md`](supabase/README.md).
- **Mode de prova.** Funciona quan no hi ha connexió configurada, o quan l'adreça acaba amb `?prova`.
  - L'eina s'obre amb dades d'exemple, que es guarden només en aquell navegador.
  - Un selector permet veure-la com a administració o com a professional.

## Com obrir-la en aquest ordinador

Des d'un terminal, a aquesta carpeta:

```bash
python3 -m http.server 8000
```

Després obre http://localhost:8000 al navegador. Si obres `index.html` fent-hi doble clic, no funciona, perquè el navegador necessita un servidor per carregar els fitxers.

### Versió en un sol fitxer (per enviar-la a algú)

```bash
python3 tools/build_single_html.py
```

Genera `dist/espai-nuda.html`, un sol fitxer que s'obre amb doble clic i no necessita servidor.
- Sempre funciona en mode de prova.
- Necessita internet per carregar la llibreria i les fonts.
- Torna a executar l'ordre cada vegada que canviïs l'eina.

## Què fa

- **Reserves:** un calendari del dia amb les sales disponibles (Sala 1 a Sala 6) en franges de mitja hora.
  - Les sales marcades com a no disponibles (a Configuració → Sales) no surten i no es poden reservar.
  - Els professionals només poden reservar hores soltes: mitja hora, hores senceres o 1 h 30 (per a teràpia de parella).
  - Cal reservar amb 48 h d'antelació com a mínim. Amb menys marge, l'eina els mostra el teu contacte.
  - Les reserves es paguen en el moment de fer-les. Fins que no estan pagades, surten com a «sense pagar» (no confirmades).
  - Poden cancel·lar fins a 24 h abans.
  - La sala 4 es pot llogar dimecres i dijous, i només quan totes les altres sales disponibles estan plenes.
  - Si hi ha l'adreça d'un script de Gmail a Configuració → Avisos per correu, cada reserva i cancel·lació d'un professional t'arriba per correu (`supabase/avisos-gmail.gs`).
  - Els festius el centre és tancat.
  - En mode real, totes aquestes normes també les comprova la base de dades.
- **Cobraments:** què et deu cada professional cada mes (franges fixes i hores soltes), com ha pagat i el número de factura. Si cancel·la a temps una reserva ja pagada, tria si vol els diners o deixar-ho com a saldo a favor, que després es pot fer servir per pagar.
- **Els meus ingressos:** el que t'han pagat els pacients cada mes, separat per Centre Inspira i consulta privada, i la factura que et fa Inspira pel lloguer d'espais (que es compta com a despesa).
- **Finances:**
  - Resultat de cada mes i punt d'equilibri del centre.
  - Visió de l'any.
  - Estimació dels impostos de cada trimestre (models 303, 130 i 115).
  - Quant falta per recuperar la inversió inicial.
- **Professionals:**
  - Fitxa de cada professional.
  - Franges fixes (matí, tarda, dia complet o exclusiu), permanència i baixes.
  - Qui ja pot entrar a l'eina.
- **Configuració:** horaris, sales, normes, com s'ha de pagar, tarifes, lloguer, despeses previstes, festius, avisos per correu i còpies de les dades.
- **Icona per al mòbil:** `icons/` (192, 512 i 180 px per a l'iPhone) i `manifest.webmanifest`. Per posar-hi el logo, substitueix aquests tres PNG.

## Estructura

- `index.html`: la pàgina.
- `css/styles.css`: l'estil.
- `js/domain.js`: les regles del centre (preus, disponibilitat, festius, finances). No depèn de la pantalla.
- `js/store.js`: l'estat de l'eina, i si es guarda al navegador o a la base de dades.
- `js/remote.js`: la connexió amb Supabase.
- `js/views/`: una pantalla per fitxer.
- `supabase/schema.sql`: les taules, els permisos i les normes de reserva de la base de dades.

No cal instal·lar ni compilar res, així que es pot publicar tal qual a GitHub Pages.
