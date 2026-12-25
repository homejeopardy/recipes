-- "Makes 2 dozen", for recipes counted in things rather than people.
alter table public.recipes add column makes text not null default '' check (char_length(makes) <= 60);
