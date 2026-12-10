-- Fase 4 del perfil clínico: agenda de citas. El negocio activa las reservas y el tutor pide una hora en un turno libre,
-- calculado con el horario semanal del negocio (bloques de 30 minutos, en hora de Chile).
alter table pymes add column agenda_activa boolean not null default false;

create table citas (
  id            uuid primary key default gen_random_uuid(),
  pyme_id       uuid not null references pymes on delete cascade,
  mascota_id    uuid not null references mascotas on delete cascade,
  tutor_id      uuid not null references usuarios on delete cascade,
  inicio        timestamptz not null,
  duracion_min  integer not null default 30 check (duracion_min between 5 and 240),
  motivo        text not null check (char_length(motivo) between 3 and 200),
  estado        text not null default 'solicitada' check (estado in ('solicitada', 'confirmada', 'rechazada', 'cancelada')),
  nota          text check (nota is null or char_length(nota) <= 200),
  cancelada_por text check (cancelada_por in ('tutor', 'negocio')),
  creado_en     timestamptz not null default now(),
  check ((estado = 'cancelada') = (cancelada_por is not null))
);
-- Un turno lo ocupa una sola cita pendiente o confirmada: así dos tutores no reservan la misma hora.
create unique index citas_turno_ocupado on citas (pyme_id, inicio) where estado in ('solicitada', 'confirmada');
create index citas_tutor on citas (tutor_id, inicio);
alter table citas enable row level security;

-- Nuevo tipo de correo: avisos de la agenda (solicitud, confirmación, rechazo y cancelación).
alter table correos drop constraint correos_tipo_check;
alter table correos add constraint correos_tipo_check
  check (tipo in ('bienvenida', 'verificacion', 'restablecer', 'cuenta_creada', 'cuenta_equipo', 'aprobacion', 'convenio', 'cobranza', 'privacidad', 'premio', 'aviso_qr', 'recordatorio_vacuna', 'cita'));
