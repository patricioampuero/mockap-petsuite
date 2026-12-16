-- Seguimiento comercial del asesor: prospectos (negocios que aún no se inscriben) e historial de gestiones.
-- Una ficha pública reclamada queda vinculada a la Pyme real y deja de mostrarse en Explorar.
create table prospectos_crm (
  id uuid primary key default gen_random_uuid(),
  pyme_id uuid references pymes on delete set null,
  nombre_negocio text not null,
  comuna_id smallint not null references comunas,
  rubro text not null check (rubro in ('veterinaria', 'tienda', 'peluqueria', 'otro')),
  telefono text,
  correo text,
  estado text not null default 'sin_contactar' check (estado in ('sin_contactar', 'contactado', 'interesado', 'en_negociacion', 'pendiente_documentacion', 'afiliado', 'no_interesado')),
  plan_interes text check (plan_interes is null or plan_interes in ('gratis', 'bronce', 'plata', 'oro')),
  responsable_id uuid references usuarios on delete set null,
  ultimo_contacto date,
  proximo_seguimiento date,
  observaciones text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index prospectos_crm_estado_idx on prospectos_crm (estado, proximo_seguimiento);
create index prospectos_crm_comuna_idx on prospectos_crm (comuna_id);
create index prospectos_crm_pyme_idx on prospectos_crm (pyme_id);

create table prospecto_gestiones (
  id uuid primary key default gen_random_uuid(),
  prospecto_id uuid not null references prospectos_crm on delete cascade,
  autor_id uuid references usuarios on delete set null,
  tipo text not null default 'nota' check (tipo in ('llamada', 'correo', 'reunion', 'visita', 'nota')),
  nota text not null,
  ocurrido_en timestamptz not null default now()
);
create index prospecto_gestiones_idx on prospecto_gestiones (prospecto_id, ocurrido_en desc);

alter table pymes add column reclamada_por_pyme_id uuid references pymes on delete set null;
alter table pymes add column reclamada_en timestamptz;

alter table prospectos_crm enable row level security;
alter table prospecto_gestiones enable row level security;
