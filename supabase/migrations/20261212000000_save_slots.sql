-- Up to 3 save slots per player: the key becomes (user_id, slot). Existing saves become slot 1.
alter table public.saves add column if not exists slot int not null default 1 check (slot between 1 and 3);
alter table public.saves drop constraint if exists saves_pkey;
alter table public.saves add primary key (user_id, slot);
