# Posar en marxa la base de dades (Supabase)

Són uns 15 minuts, i només s'han de fer una vegada. Els noms dels menús de Supabase poden variar una mica.

## 1. Crear el projecte

1. Crea un compte a [supabase.com](https://supabase.com). El pla gratuït ja va bé.
2. Crea un projecte nou (**New project**):
   - **Nom:** `espai-nuda`.
   - **Database password:** posa-n'hi una de llarga i guarda-la al teu gestor de contrasenyes. No la necessitaràs gaire, i no l'has de passar a ningú.
   - **Region:** una d'Europa (Frankfurt, París o Irlanda), perquè les dades es quedin a la Unió Europea.
3. Espera un parell de minuts que el projecte estigui a punt.

## 2. Crear les taules

1. Al menú de l'esquerra, obre **SQL Editor** i fes **New query**.
2. Obre el fitxer [`schema.sql`](schema.sql), copia'n tot el contingut i enganxa'l.
3. Prem **Run**. Ha de sortir *Success. No rows returned*.

## 3. Tancar el registre

Només ha de poder entrar la gent a qui tu creïs l'usuari.

- A **Authentication → Sign In / Providers**, desactiva **Allow new users to sign up** i desa.

## 4. Crear el teu usuari

1. A **Authentication → Users**, prem **Add user → Create new user**.
2. Posa-hi el teu correu i una contrasenya, i marca **Auto Confirm User**.

## 5. Passar-me les dues dades de connexió

A **Project Settings → API Keys** (o **Data API**) hi trobaràs:

- **Project URL**, que s'assembla a `https://abcdefgh.supabase.co`.
- La clau **anon public** o **publishable**.

Aquestes dues dades són públiques: van dins del codi de l'eina. El que protegeix les dades són els permisos de la base de dades.

**No passis mai la clau `service_role` o `secret`.** Aquesta clau salta tots els permisos.

## 6. Entrar per primer cop

1. Obre l'eina i entra amb el teu correu i la teva contrasenya.
2. L'eina et mostrarà una línia per fer-te administració. Copia-la, enganxa-la a **SQL Editor** i prem **Run**.
3. Recarrega l'eina. Ja hi ets.

La primera vegada, l'eina desa a la base de dades la configuració inicial: horaris, tarifes, despeses previstes i inversió.

Si vols passar-hi les dades que tens a la versió de prova:

1. A la versió de prova, ves a **Configuració → Dades → Descarrega una còpia**.
2. A la versió real, ves a **Configuració → Dades → Recupera una còpia**.

## 7. Donar accés a una professional (per exemple, la Mar)

1. A l'eina, a **Professionals**, posa el seu correu a la seva fitxa.
2. A Supabase, a **Authentication → Users → Add user → Create new user**:
   - posa-hi el mateix correu;
   - posa-hi una contrasenya provisional;
   - marca **Auto Confirm User**.
3. Envia-li l'adreça de l'eina, el correu i la contrasenya provisional. Quan entri, la pot canviar al botó **Contrasenya**.

La primera vegada que entra, l'eina la vincula a la seva fitxa. A **Professionals** veuràs "Ja pot entrar a l'eina".

**Què pot fer una professional:**
- Veu el calendari. Les reserves de les altres hi surten com a "Ocupat", sense noms ni preus.
- Veu les seves reserves i el que té pendent de pagar.
- Pot reservar i cancel·lar.

Totes les normes les comprova la base de dades, encara que algú intentés saltar-se l'eina:
- 48 h d'antelació;
- solapaments;
- festius;
- la teva sala i les sales no disponibles;
- cancel·lacions fins a 24 h abans.

**Avisos per correu:** quan una professional reserva o cancel·la, la base de dades crida l'script de Gmail de `avisos-gmail.gs` (si n'has posat l'adreça a Configuració → Avisos per correu) i et fa arribar un correu. Fa servir l'extensió `pg_net`, que `schema.sql` activa.

**Si oblida la contrasenya:** a **Authentication → Users**, obre el seu usuari i posa-li'n una de nova.

**Si deixa el centre:** desmarca **Actiu** a la seva fitxa. Ja no podrà entrar.

## Coses a saber del pla gratuït

- **Pausa per inactivitat.** Si passa una setmana sense que ningú obri l'eina, Supabase posa el projecte en pausa. Es reactiva des del panell amb **Restore project**. Si l'eina es fa servir cada setmana, no passa.
- **Còpies de seguretat.** El pla gratuït no en fa. Descarrega'n una de tant en tant a **Configuració → Dades**.

## Mode de prova

Si a l'adreça de l'eina hi afegeixes `?prova`, l'eina s'obre amb les dades d'exemple. Per exemple: `https://usuari.github.io/espai-nuda/?prova`.

- Les dades d'aquest mode es queden en aquell navegador.
- No toca les dades reals.

Va bé per ensenyar l'eina a algú o per provar coses.
