-- Perfil público de atención: urgencias 24 horas, atención a domicilio y especies que atiende el negocio, y el equipo
-- que el dueño decide mostrar (nombre, cargo y especialidad). Todo opcional: los negocios existentes quedan sin marcar
-- y su equipo, oculto.
alter table pymes add column urgencias_24h boolean not null default false;
alter table pymes add column a_domicilio boolean not null default false;
alter table pymes add column especies text[] not null default '{}';
alter table pymes add constraint pymes_especies_check
  check (especies <@ array['perros', 'gatos', 'exoticos', 'aves', 'roedores', 'equinos', 'granja']::text[]);

alter table miembros add column perfil_publico boolean not null default false;
alter table miembros add column cargo text check (char_length(cargo) <= 60);
alter table miembros add column especialidad text check (char_length(especialidad) <= 80);
-- Solo se muestra quien tiene cargo.
alter table miembros add constraint miembros_perfil_publico_cargo check (not perfil_publico or char_length(cargo) >= 2);
