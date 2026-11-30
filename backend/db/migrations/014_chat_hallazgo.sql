-- Chat entre el tutor y quien encuentra su mascota, sin cuenta. Usa las mismas conversaciones del chat con
-- negocios y ONG: la conversación apunta a la mascota, y quien la encontró entra con un enlace privado.
alter table conversaciones add column mascota_id uuid references mascotas on delete cascade;
alter table conversaciones add column hallador_nombre text check (length(hallador_nombre) <= 80);
alter table conversaciones add column hallador_contacto text check (length(hallador_contacto) <= 120);
alter table conversaciones add column hallador_correo text check (length(hallador_correo) <= 254);
alter table conversaciones add column cerrado_en timestamptz;
-- Último aviso por correo a cada lado, para no enviar uno por mensaje.
alter table conversaciones add column aviso_hallador_en timestamptz;
alter table conversaciones add column aviso_tutor_en timestamptz;
alter table conversaciones drop constraint conversaciones_una_entidad;
alter table conversaciones add constraint conversaciones_una_entidad check (num_nonnulls(pyme_id, ong_id, mascota_id) = 1);
create index conversaciones_mascota_idx on conversaciones (mascota_id) where mascota_id is not null;

-- Enlaces privados de quien encontró la mascota: el primero queda en su navegador y cada aviso por correo trae
-- otro. Se guardan como SHA-256, igual que los enlaces de cuenta.
create table secretos_chat (
  secreto_hash bytea primary key,
  conversacion_id uuid not null references conversaciones on delete cascade,
  creado_en timestamptz not null default now()
);
create index secretos_chat_conversacion_idx on secretos_chat (conversacion_id);

-- Como el resto de las tablas (003): sin políticas, la API REST pública de Supabase no la ve.
alter table secretos_chat enable row level security;
