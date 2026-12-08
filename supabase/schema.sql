-- Espai Nuda · base de dades a Supabase
--
-- Com fer-lo servir: Supabase → SQL Editor → New query → enganxa tot aquest fitxer → Run.
-- Es pot tornar a executar sense perdre dades: només crea el que falta i actualitza les funcions.
--
-- Qui pot fer què:
--   · Administració (tu): llegeix i escriu tot.
--   · Professionals: no tenen accés directe a cap taula. Només poden fer servir tres funcions:
--       pro_state()      el calendari (les reserves de les altres, sense noms ni preus) i les seves dades;
--       book_hour()      reservar hores soltes, amb totes les normes comprovades aquí;
--       cancel_booking() cancel·lar una reserva seva, fins a 24 h abans.
--   · Avisos: quan un professional reserva o cancel·la, la base de dades demana a un script del teu Gmail
--     que t'enviï un correu (si n'has posat l'adreça a Configuració → Avisos per correu).

create extension if not exists btree_gist with schema extensions;
-- pg_net: perquè la base de dades pugui avisar l'script de Gmail (avisos per correu).
do $$
begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  create extension if not exists pg_net;
end $$;

-- ========== Taules ==========

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- 'public': horaris, normes, sales i tarifes (ho veuen els professionals).
-- 'private': lloguer i altres xifres teves (només administració).
create table if not exists public.config (
  id text primary key check (id in ('public', 'private')),
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.professionals (
  id text primary key,
  user_id uuid unique references auth.users (id) on delete set null,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.contracts (
  id text primary key,
  pro_id text not null,
  room_id text not null,
  format text not null check (format in ('mati', 'tarda', 'dia', 'exclusiu')),
  weekday int check (weekday between 0 and 6),
  start_date date not null,
  end_date date,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.bookings (
  id text primary key,
  kind text not null check (kind in ('hora', 'bloqueig')),
  pro_id text,
  room_id text not null,
  day date not null,
  start_time time not null,
  end_time time not null,
  status text not null default 'confirmada' check (status in ('confirmada', 'cancelada')),
  data jsonb not null default '{}'::jsonb,
  constraint bookings_hours check (end_time > start_time),
  -- Dues reserves confirmades no poden ocupar la mateixa sala a la mateixa hora.
  constraint bookings_no_overlap exclude using gist (
    room_id with =,
    (tsrange(day + start_time, day + end_time)) with &&
  ) where (status = 'confirmada') deferrable initially deferred
);

-- Pagaments: la clau és el cobrament ('b:<reserva>' o 'c:<franja fixa>:<aaaa-mm>').
create table if not exists public.payments (
  id text primary key,
  pro_id text,
  data jsonb not null default '{}'::jsonb
);

-- Les teves dades: sessions, moviments, totals del mes, despeses previstes i inversió inicial.
create table if not exists public.admin_items (
  kind text not null check (kind in ('sessions', 'transactions', 'monthlyTotals', 'expenses', 'investments')),
  id text not null,
  data jsonb not null,
  primary key (kind, id)
);

create index if not exists bookings_day_idx on public.bookings (day);
create index if not exists bookings_pro_idx on public.bookings (pro_id);
create index if not exists contracts_pro_idx on public.contracts (pro_id);
create index if not exists payments_pro_idx on public.payments (pro_id);

-- ========== Qui és qui ==========

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.my_pro_id() returns text
language sql stable security definer set search_path = public as $$
  select id from public.professionals
  where user_id = auth.uid() and coalesce((data ->> 'active')::boolean, true)
  limit 1;
$$;

-- Diu a l'eina qui ha entrat. La primera vegada que entra un professional, el vincula a la seva fitxa
-- si el correu coincideix (i el correu està confirmat).
create or replace function public.whoami() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_pro text;
begin
  if v_uid is null then
    return jsonb_build_object('role', 'none');
  end if;
  if public.is_admin() then
    return jsonb_build_object('role', 'admin');
  end if;

  select id into v_pro from public.professionals where user_id = v_uid;
  if v_pro is null then
    select email, email_confirmed_at into v_email, v_confirmed from auth.users where id = v_uid;
    if v_email is not null and v_confirmed is not null then
      update public.professionals set user_id = v_uid
       where id = (
         select id from public.professionals
          where user_id is null and lower(trim(data ->> 'email')) = lower(v_email)
          limit 1)
      returning id into v_pro;
    end if;
  end if;

  if v_pro is null then
    return jsonb_build_object('role', 'none', 'needsAdmin', not exists (select 1 from public.admins));
  end if;
  if public.my_pro_id() is null then
    return jsonb_build_object('role', 'inactive');
  end if;
  return jsonb_build_object('role', 'pro', 'proId', v_pro);
end $$;

-- ========== Calendari ==========

create or replace function public.local_now() returns timestamp
language sql stable set search_path = public as $$
  select (now() at time zone 'Europe/Madrid');
$$;

create or replace function public.easter_sunday(y int) returns date
language plpgsql immutable set search_path = public as $$
declare
  a int; b int; c int; d int; e int; f int; g int; h int; i int; k int; l int; m int;
begin
  a := y % 19; b := y / 100; c := y % 100; d := b / 4; e := b % 4;
  f := (b + 8) / 25; g := (b - f + 1) / 3;
  h := (19 * a + b - d - g + 15) % 30;
  i := c / 4; k := c % 4;
  l := (32 + 2 * e + 2 * i - h - k) % 7;
  m := (a + 11 * h + 22 * l) / 451;
  return make_date(y, (h + l - 7 * m + 114) / 31, ((h + l - 7 * m + 114) % 31) + 1);
end $$;

-- Festius de Catalunya i locals de Barcelona (la mateixa llista que l'eina).
create or replace function public.holiday_name(p_day date) returns text
language sql immutable set search_path = public as $$
  with yr as (
    select extract(year from p_day)::int as n, public.easter_sunday(extract(year from p_day)::int) as e
  )
  select h.name
  from yr, lateral (values
    (make_date(yr.n, 1, 1), 'Cap d''Any'),
    (make_date(yr.n, 1, 6), 'Reis'),
    (yr.e - 2, 'Divendres Sant'),
    (yr.e + 1, 'Dilluns de Pasqua'),
    (make_date(yr.n, 5, 1), 'Festa del Treball'),
    (yr.e + 50, 'Segona Pasqua'),
    (make_date(yr.n, 6, 24), 'Sant Joan'),
    (make_date(yr.n, 8, 15), 'L''Assumpció'),
    (make_date(yr.n, 9, 11), 'Diada'),
    (make_date(yr.n, 9, 24), 'La Mercè'),
    (make_date(yr.n, 10, 12), 'Festa Nacional'),
    (make_date(yr.n, 11, 1), 'Tots Sants'),
    (make_date(yr.n, 12, 6), 'Dia de la Constitució'),
    (make_date(yr.n, 12, 8), 'La Immaculada'),
    (make_date(yr.n, 12, 25), 'Nadal'),
    (make_date(yr.n, 12, 26), 'Sant Esteve')
  ) as h (d, name)
  where h.d = p_day
  limit 1;
$$;

-- Motiu pel qual el centre és tancat un dia, o null si obre.
create or replace function public.closed_reason(p_day date, s jsonb) returns text
language plpgsql stable set search_path = public as $$
declare
  v_iso text := to_char(p_day, 'YYYY-MM-DD');
  v_name text;
begin
  if not coalesce(s -> 'openDays', '[]'::jsonb) @> to_jsonb(extract(dow from p_day)::int) then
    return 'el centre no obre aquest dia';
  end if;
  select coalesce(nullif(c ->> 'name', ''), 'tancat') into v_name
    from jsonb_array_elements(coalesce(s -> 'closures', '[]'::jsonb)) c
   where c ->> 'date' = v_iso
   limit 1;
  if v_name is not null then
    return lower(v_name);
  end if;
  v_name := public.holiday_name(p_day);
  if v_name is not null and not coalesce(s -> 'holidaysOpen', '[]'::jsonb) @> to_jsonb(v_iso) then
    return 'festiu: ' || lower(v_name);
  end if;
  return null;
end $$;

-- Tot el que ocupa alguna sala un dia: franges fixes i reserves confirmades.
create or replace function public.busy_on(p_day date)
returns table (room_id text, start_time time, end_time time)
language sql stable security definer set search_path = public as $$
  select c.room_id,
         (case when c.format = 'exclusiu' then cfg.s ->> 'openTime' else cfg.s -> 'franges' -> c.format ->> 0 end)::time,
         (case when c.format = 'exclusiu' then cfg.s ->> 'closeTime' else cfg.s -> 'franges' -> c.format ->> 1 end)::time
    from public.contracts c,
         (select data -> 'settings' as s from public.config where id = 'public') cfg
   where c.start_date <= p_day
     and (c.end_date is null or c.end_date >= p_day)
     and (c.format = 'exclusiu' or c.weekday = extract(dow from p_day)::int)
  union all
  select b.room_id, b.start_time, b.end_time
    from public.bookings b
   where b.day = p_day and b.status = 'confirmada';
$$;

-- ========== Professionals ==========

-- El que veu un professional: la configuració pública, la seva fitxa, i el calendari.
-- De les reserves i franges de les altres només veu la sala i les hores (surten com a "Ocupat").
create or replace function public.pro_state() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_pro text := public.my_pro_id();
begin
  if v_pro is null then
    raise exception 'El teu usuari no té accés.';
  end if;
  return jsonb_build_object(
    'config', (select data from public.config where id = 'public'),
    'me', (
      select jsonb_build_object('id', p.id, 'name', p.data ->> 'name', 'email', p.data ->> 'email',
                                'active', true, 'color', coalesce((p.data ->> 'color')::int, 0))
        from public.professionals p
       where p.id = v_pro),
    'contracts', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id,
               'proId', case when c.pro_id = v_pro then c.pro_id end,
               'roomId', c.room_id, 'format', c.format, 'weekday', c.weekday,
               'start', c.start_date, 'end', c.end_date,
               'price', case when c.pro_id = v_pro then c.data -> 'price' end))
        from public.contracts c
       where c.end_date is null or c.end_date >= current_date - 31), '[]'::jsonb),
    'bookings', coalesce((
      select jsonb_agg(
               (case when b.pro_id = v_pro then b.data - 'note' else '{}'::jsonb end)
               || jsonb_build_object(
                    'id', b.id, 'kind', b.kind,
                    'proId', case when b.pro_id = v_pro then b.pro_id end,
                    'roomId', b.room_id, 'date', b.day,
                    'start', to_char(b.start_time, 'HH24:MI'), 'end', to_char(b.end_time, 'HH24:MI'),
                    'status', b.status))
        from public.bookings b
       where b.pro_id = v_pro
          or (b.status = 'confirmada' and b.day >= current_date - 14)), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_object_agg(pay.id, pay.data)
        from public.payments pay
       where pay.pro_id = v_pro), '{}'::jsonb)
  );
end $$;

-- ========== Avisos per correu ==========

-- «dimecres 10 de desembre»
create or replace function public.fmt_day_ca(p_day date) returns text
language sql immutable set search_path = public as $$
  select (array['diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte'])[extract(dow from p_day)::int + 1]
         || ' ' || extract(day from p_day)::int || ' '
         || (array['de gener', 'de febrer', 'de març', 'd''abril', 'de maig', 'de juny', 'de juliol', 'd''agost',
                   'de setembre', 'd''octubre', 'de novembre', 'de desembre'])[extract(month from p_day)::int];
$$;

create or replace function public.fmt_eur(p numeric) returns text
language sql immutable set search_path = public as $$
  select replace(to_char(coalesce(p, 0), 'FM999990.00'), '.', ',') || ' €';
$$;

-- Demana a l'script del teu Gmail que t'enviï un correu. Si no hi ha script o falla, la reserva es fa igualment.
create or replace function public.send_notice(p_subject text, p_body text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  v_url text;
begin
  select nullif(trim(data #>> '{settings,noticeUrl}'), '') into v_url from public.config where id = 'private';
  if v_url is null or v_url !~ '^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$' then
    return;
  end if;
  perform net.http_post(
    url => v_url,
    body => jsonb_build_object('subject', p_subject, 'body', p_body),
    timeout_milliseconds => 10000);
exception when others then
  raise warning 'No s''ha pogut enviar l''avís: %', sqlerrm;
end $$;

-- Correu de prova, des de Configuració (només administració).
create or replace function public.test_notice(p_url text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Només l''administració pot fer això.';
  end if;
  if coalesce(trim(p_url), '') !~ '^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$' then
    raise exception 'Aquesta adreça no és la d''un script de Gmail.';
  end if;
  perform net.http_post(
    url => trim(p_url),
    body => jsonb_build_object(
      'subject', 'Espai Nuda · correu de prova',
      'body', 'Si llegeixes això, els avisos funcionen: et farem saber cada reserva i cada cancel·lació dels professionals.'),
    timeout_milliseconds => 10000);
end $$;

-- Reserva d'hores soltes d'un professional. Comprova les mateixes normes que l'eina.
create or replace function public.book_hour(p_room text, p_day date, p_start time, p_end time)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_pro text := public.my_pro_id();
  cfg jsonb;
  s jsonb;
  v_size text;
  v_room_name text;
  v_available boolean;
  v_pro_name text;
  v_mins int;
  v_step int;
  v_hours numeric;
  v_reason text;
  v_price numeric;
  v_m time;
  v_id text;
begin
  if v_pro is null then
    raise exception 'El teu usuari no té accés per reservar.';
  end if;
  select data into cfg from public.config where id = 'public';
  s := cfg -> 'settings';

  select r ->> 'size', coalesce(nullif(r ->> 'name', ''), p_room), coalesce((r ->> 'available')::boolean, true)
    into v_size, v_room_name, v_available
    from jsonb_array_elements(cfg -> 'rooms') r
   where r ->> 'id' = p_room;
  if v_size is null then
    raise exception 'Aquesta sala no existeix.';
  end if;
  if not v_available then
    raise exception 'Aquesta sala ara mateix no està disponible.';
  end if;

  v_reason := public.closed_reason(p_day, s);
  if v_reason is not null then
    raise exception 'El centre està tancat aquest dia (%).', v_reason;
  end if;

  if p_end <= p_start then
    raise exception 'L''hora de final ha de ser posterior a la d''inici.';
  end if;
  if p_start < (s ->> 'openTime')::time or p_end > (s ->> 'closeTime')::time then
    raise exception 'L''horari del centre és de % a %.', s ->> 'openTime', s ->> 'closeTime';
  end if;

  v_mins := (extract(epoch from (p_end - p_start)) / 60)::int;
  v_step := case when coalesce((s ->> 'halfHourSteps')::boolean, false) then 30 else 60 end;
  if extract(epoch from p_start)::int % 1800 <> 0
     or extract(epoch from p_end)::int % 1800 <> 0
     or not (v_mins = 30
             or (v_mins = 90 and coalesce((s ->> 'allow90')::boolean, false))
             or v_mins % v_step = 0) then
    raise exception 'Aquesta durada no es pot reservar.';
  end if;

  v_hours := extract(epoch from ((p_day + p_start) - public.local_now())) / 3600;
  if v_hours < 0 then
    raise exception 'Aquesta hora ja ha passat.';
  end if;
  if v_hours < coalesce((s ->> 'minNoticeHours')::numeric, 48) then
    raise exception 'Cal reservar amb % h d''antelació com a mínim. Per a menys temps, contacta directament.',
      coalesce(s ->> 'minNoticeHours', '48');
  end if;

  -- Les reserves d'un mateix dia es fan d'una en una, perquè dues persones no agafin la mateixa franja alhora.
  perform pg_advisory_xact_lock(hashtext('espai-nuda:' || p_day::text));

  if exists (
    select 1 from public.busy_on(p_day) x
     where x.room_id = p_room and x.start_time < p_end and p_start < x.end_time
  ) then
    raise exception 'Aquesta sala ja està ocupada en aquesta franja.';
  end if;

  -- La teva sala: només els dies marcats i, si està activat, quan totes les altres sales disponibles són plenes.
  if p_room = s ->> 'ownRoomId' then
    if not coalesce(s -> 'ownRoomRentDays', '[]'::jsonb) @> to_jsonb(extract(dow from p_day)::int) then
      raise exception 'Aquesta sala no es lloga aquest dia.';
    end if;
    if coalesce((s ->> 'ownRoomOnlyWhenFull')::boolean, true) then
      for i in 0 .. (v_mins / 30) - 1 loop
        v_m := p_start + make_interval(mins => i * 30);
        if exists (
          select 1 from jsonb_array_elements(cfg -> 'rooms') r
           where r ->> 'id' <> p_room
             and coalesce((r ->> 'available')::boolean, true)
             and not exists (
               select 1 from public.busy_on(p_day) x
                where x.room_id = r ->> 'id' and x.start_time <= v_m and v_m < x.end_time)
        ) then
          raise exception 'Aquesta sala només s''ofereix quan totes les altres estan ocupades.';
        end if;
      end loop;
    end if;
  end if;

  v_price := case
    when v_mins = 30 then (cfg #>> array['tariffs', v_size, 'halfHour'])::numeric
    when v_mins = 90 and coalesce((cfg #>> array['tariffs', v_size, 'ninety'])::numeric, 0) > 0
      then (cfg #>> array['tariffs', v_size, 'ninety'])::numeric
    else round(v_mins / 60.0 * (cfg #>> array['tariffs', v_size, 'hour'])::numeric, 2)
  end;

  v_id := replace(gen_random_uuid()::text, '-', '');
  insert into public.bookings (id, kind, pro_id, room_id, day, start_time, end_time, status, data)
  values (v_id, 'hora', v_pro, p_room, p_day, p_start, p_end, 'confirmada',
          jsonb_build_object('price', v_price, 'createdAt', now(), 'createdBy', 'pro', 'note', ''));

  select coalesce(nullif(data ->> 'name', ''), 'Un professional') into v_pro_name from public.professionals where id = v_pro;
  perform public.send_notice(
    format('Nova reserva: %s · %s, %s–%s', v_pro_name, public.fmt_day_ca(p_day), to_char(p_start, 'HH24:MI'), to_char(p_end, 'HH24:MI')),
    format(E'%s ha reservat la %s.\n\nDia: %s de %s\nHora: %s–%s\nPreu: %s (encara sense pagar)\n\nHo pots veure a l''eina: https://mcpnuda.github.io/espai-nuda/',
      v_pro_name, lower(v_room_name), public.fmt_day_ca(p_day), extract(year from p_day)::int,
      to_char(p_start, 'HH24:MI'), to_char(p_end, 'HH24:MI'), public.fmt_eur(v_price)));
  return jsonb_build_object('id', v_id, 'price', v_price);
end $$;

-- Un professional cancel·la una reserva seva, com a mínim amb l'antelació que marquen les normes.
create or replace function public.cancel_booking(p_id text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  v_pro text := public.my_pro_id();
  b public.bookings;
  v_cancel numeric;
  v_pro_name text;
  v_room_name text;
  v_paid boolean;
begin
  select * into b from public.bookings where id = p_id for update;
  if not found or v_pro is null or b.pro_id is distinct from v_pro or b.kind <> 'hora' then
    raise exception 'No s''ha trobat la reserva.';
  end if;
  if b.status = 'cancelada' then
    return;
  end if;
  select coalesce((data #>> '{settings,cancelHours}')::numeric, 24) into v_cancel
    from public.config where id = 'public';
  if extract(epoch from ((b.day + b.start_time) - public.local_now())) / 3600 < v_cancel then
    raise exception 'Ja no es pot cancel·lar: falten menys de % h. Contacta directament.', v_cancel;
  end if;
  update public.bookings
     set status = 'cancelada',
         data = data || jsonb_build_object('cancelledAt', now(), 'lateCancel', false)
   where id = p_id;

  select coalesce(nullif(data ->> 'name', ''), 'Un professional') into v_pro_name from public.professionals where id = v_pro;
  select coalesce(nullif(r ->> 'name', ''), b.room_id) into v_room_name
    from public.config c, jsonb_array_elements(c.data -> 'rooms') r
   where c.id = 'public' and r ->> 'id' = b.room_id;
  v_paid := exists (select 1 from public.payments where id = 'b:' || p_id);
  perform public.send_notice(
    format('Reserva cancel·lada: %s · %s, %s–%s', v_pro_name, public.fmt_day_ca(b.day), to_char(b.start_time, 'HH24:MI'), to_char(b.end_time, 'HH24:MI')),
    format(E'%s ha cancel·lat la reserva de la %s.\n\nDia: %s de %s\nHora: %s–%s\n\nLa franja torna a estar lliure.%s',
      v_pro_name, lower(coalesce(v_room_name, b.room_id)), public.fmt_day_ca(b.day), extract(year from b.day)::int,
      to_char(b.start_time, 'HH24:MI'), to_char(b.end_time, 'HH24:MI'),
      case when v_paid then E'\nJa l''havia pagada: cal retornar-li l''import o descomptar-lo de la propera reserva.' else '' end));
end $$;

-- ========== Permisos ==========

alter table public.admins enable row level security;
alter table public.config enable row level security;
alter table public.professionals enable row level security;
alter table public.contracts enable row level security;
alter table public.bookings enable row level security;
alter table public.payments enable row level security;
alter table public.admin_items enable row level security;

-- Només l'administració llegeix i escriu les taules. Els professionals passen per les funcions de dalt.
do $$
declare t text;
begin
  foreach t in array array['config', 'professionals', 'contracts', 'bookings', 'payments', 'admin_items'] loop
    execute format('drop policy if exists "administracio" on public.%I', t);
    execute format(
      'create policy "administracio" on public.%I for all to authenticated
         using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

revoke all on function public.busy_on(date) from public, anon, authenticated;
revoke all on function public.send_notice(text, text) from public, anon, authenticated;
revoke all on function public.test_notice(text) from public, anon;
revoke all on function public.fmt_day_ca(date) from public, anon;
revoke all on function public.fmt_eur(numeric) from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.my_pro_id() from public, anon;
revoke all on function public.whoami() from public, anon;
revoke all on function public.pro_state() from public, anon;
revoke all on function public.book_hour(text, date, time, time) from public, anon;
revoke all on function public.cancel_booking(text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.my_pro_id() to authenticated;
grant execute on function public.whoami() to authenticated;
grant execute on function public.pro_state() to authenticated;
grant execute on function public.book_hour(text, date, time, time) to authenticated;
grant execute on function public.cancel_booking(text) to authenticated;
grant execute on function public.test_notice(text) to authenticated;
