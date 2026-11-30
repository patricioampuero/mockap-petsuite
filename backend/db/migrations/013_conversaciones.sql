-- Chat entre un tutor y un negocio o una ONG: una conversación por pareja, con sus mensajes.
-- Cada lado guarda hasta cuándo leyó, para contar los mensajes sin leer.
create table conversaciones (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references usuarios on delete cascade,
  pyme_id uuid references pymes on delete cascade,
  ong_id uuid references ongs on delete cascade,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  leido_tutor_en timestamptz,
  leido_entidad_en timestamptz,
  constraint conversaciones_una_entidad check ((pyme_id is null) <> (ong_id is null))
);
create unique index conversaciones_tutor_pyme_idx on conversaciones (tutor_id, pyme_id) where pyme_id is not null;
create unique index conversaciones_tutor_ong_idx on conversaciones (tutor_id, ong_id) where ong_id is not null;
create index conversaciones_pyme_idx on conversaciones (pyme_id, actualizado_en desc);
create index conversaciones_ong_idx on conversaciones (ong_id, actualizado_en desc);

create table mensajes_chat (
  id uuid primary key default gen_random_uuid(),
  conversacion_id uuid not null references conversaciones on delete cascade,
  de text not null check (de in ('tutor', 'entidad')),
  autor_id uuid references usuarios on delete set null,
  texto text not null check (length(texto) between 1 and 1000),
  creado_en timestamptz not null default now()
);
create index mensajes_chat_conversacion_idx on mensajes_chat (conversacion_id, creado_en);

-- Como el resto de las tablas (003): sin políticas, la API REST pública de Supabase no las ve.
alter table conversaciones enable row level security;
alter table mensajes_chat enable row level security;

-- Las consultas que ya existían pasan al chat: la pregunta del tutor y, si la hubo, la respuesta del negocio.
-- Quedan como leídas por ambos lados, salvo una consulta que el negocio todavía no abría.
insert into conversaciones (tutor_id, pyme_id, creado_en, actualizado_en, leido_tutor_en, leido_entidad_en)
select c.remitente_id, c.pyme_id, min(c.creado_en), max(coalesce(c.respondido_en, c.creado_en)), max(coalesce(c.respondido_en, c.creado_en)),
  case when bool_or(c.estado = 'nuevo') then null else max(coalesce(c.respondido_en, c.creado_en)) end
from contactos_pymes c
where c.remitente_id is not null
group by c.remitente_id, c.pyme_id;

insert into mensajes_chat (conversacion_id, de, autor_id, texto, creado_en)
select v.id, 'tutor', c.remitente_id, left(c.mensaje, 1000), c.creado_en
from contactos_pymes c join conversaciones v on v.tutor_id = c.remitente_id and v.pyme_id = c.pyme_id
where length(trim(c.mensaje)) > 0
union all
select v.id, 'entidad', null, left(c.respuesta, 1000), c.respondido_en
from contactos_pymes c join conversaciones v on v.tutor_id = c.remitente_id and v.pyme_id = c.pyme_id
where length(trim(coalesce(c.respuesta, ''))) > 0 and c.respondido_en is not null;
