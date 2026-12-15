-- Fase 3 del perfil clínico: certificados verificables con QR y archivos adjuntos a los registros de la ficha.

-- Archivos (PDF, JPG o PNG de hasta 2 MB) que la clínica adjunta a uno de sus registros: exámenes, informes o recetas.
-- Son privados: solo los descargan el tutor y las clínicas con acceso vigente a la ficha. Se borran con la mascota.
create table adjuntos_clinicos (
  id          uuid primary key default gen_random_uuid(),
  mascota_id  uuid not null references mascotas on delete cascade,
  registro_id text not null check (char_length(registro_id) between 1 and 60),
  pyme_id     uuid references pymes on delete set null,
  clinica     text not null check (char_length(clinica) between 1 and 100),
  nombre      text not null check (char_length(nombre) between 1 and 120),
  mime        text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png')),
  datos       bytea not null,
  bytes       integer not null check (bytes between 1 and 2000000),
  subido_por  uuid references usuarios on delete set null,
  subido_en   timestamptz not null default now()
);
create index adjuntos_clinicos_mascota on adjuntos_clinicos (mascota_id, subido_en);
alter table adjuntos_clinicos enable row level security;

-- Certificado emitido por una clínica. Guarda una copia de los datos al emitirlo, para que no cambie después.
-- Su código (aleatorio) abre la verificación pública #certificado/<código>; anularlo no lo borra.
create table certificados (
  id               uuid primary key default gen_random_uuid(),
  codigo           text not null unique check (codigo ~ '^[A-Za-z0-9_-]{16,40}$'),
  mascota_id       uuid not null references mascotas on delete cascade,
  pyme_id          uuid references pymes on delete set null,
  clinica          text not null check (char_length(clinica) between 1 and 100),
  veterinario      text not null check (char_length(veterinario) between 1 and 100),
  tipo             text not null check (tipo in ('vacunas', 'salud')),
  contenido        jsonb not null,
  emitido_por      uuid references usuarios on delete set null,
  emitido_en       timestamptz not null default now(),
  anulado_en       timestamptz,
  motivo_anulacion text check (motivo_anulacion is null or char_length(motivo_anulacion) between 5 and 200),
  check ((anulado_en is null) = (motivo_anulacion is null))
);
create index certificados_mascota on certificados (mascota_id, emitido_en);
alter table certificados enable row level security;
