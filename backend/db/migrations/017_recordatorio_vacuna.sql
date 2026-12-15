-- Recordatorio de vacuna: la clínica con acceso a la ficha avisa al tutor por correo que una dosis vence pronto.
-- El peso de cada atención va en la ficha (JSONB), así que no necesita columnas nuevas.
alter table correos drop constraint correos_tipo_check;
alter table correos add constraint correos_tipo_check
  check (tipo in ('bienvenida', 'verificacion', 'restablecer', 'cuenta_creada', 'cuenta_equipo', 'aprobacion', 'convenio', 'cobranza', 'privacidad', 'premio', 'aviso_qr', 'recordatorio_vacuna'));
