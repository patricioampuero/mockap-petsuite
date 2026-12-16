-- Inteligencia de demanda local: búsquedas de Explorar agregadas por día, comuna, rubro y consulta normalizada.
-- No guarda usuario, IP ni datos personales; comuna_id 0 y rubro '' significan «sin filtro».
create table busquedas_explorar (
  id bigint generated always as identity primary key,
  dia date not null,
  comuna_id smallint not null default 0 check (comuna_id >= 0),
  rubro text not null default '' check (rubro in ('', 'veterinaria', 'tienda', 'peluqueria', 'otro')),
  consulta text not null default '',
  resultados integer not null default 0 check (resultados >= 0),
  total integer not null default 1 check (total > 0),
  unique (dia, comuna_id, rubro, consulta)
);
create index busquedas_explorar_dia_idx on busquedas_explorar (dia, comuna_id);

alter table busquedas_explorar enable row level security;
