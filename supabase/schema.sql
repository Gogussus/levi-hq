-- Levi HQ: tabellen voor synchronisatie tussen apparaten.
-- Plak dit hele bestand in Supabase > SQL Editor en klik op Run. Meerdere keren uitvoeren kan geen kwaad.
--
-- Elke tabel bewaart per gebruiker één rij per regel. Door row level security kan
-- iedere gebruiker alleen zijn eigen rijen lezen en schrijven.

create or replace function public.levi_hq_stempel() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Een oudere wijziging (van een apparaat dat offline was) overschrijft nooit een nieuwere.
  if tg_op = 'UPDATE' and new.gewijzigd < old.gewijzigd then return null; end if;
  new.server := clock_timestamp();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['taken', 'betalingen', 'afspraken', 'projecten'] loop
    execute format($f$
      create table if not exists public.%1$I (
        user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
        id         text        not null,
        data       jsonb       not null default '{}'::jsonb,
        verwijderd boolean     not null default false,
        gewijzigd  timestamptz not null default now(),   -- wanneer het apparaat de regel wijzigde
        server     timestamptz not null default now(),   -- wanneer de cloud de wijziging ontving
        primary key (user_id, id)
      )$f$, t);
    execute format('create index if not exists %1$s_server on public.%1$I (user_id, server)', t);
    execute format('alter table public.%1$I enable row level security', t);
    execute format('drop policy if exists "eigen rijen" on public.%1$I', t);
    execute format($f$
      create policy "eigen rijen" on public.%1$I for all to authenticated
        using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)$f$, t);
    execute format('drop trigger if exists stempel on public.%1$I', t);
    execute format('create trigger stempel before insert or update on public.%1$I for each row execute function public.levi_hq_stempel()', t);
    execute format('revoke all on public.%1$I from anon', t);
    execute format('grant select, insert, update on public.%1$I to authenticated', t);
    -- Live bijwerken op andere apparaten.
    begin
      execute format('alter publication supabase_realtime add table public.%1$I', t);
    exception when duplicate_object then null; when undefined_object then null;
    end;
  end loop;
end $$;
