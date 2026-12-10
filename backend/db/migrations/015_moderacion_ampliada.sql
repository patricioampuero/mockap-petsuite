-- Moderación ampliada: además de publicaciones y comentarios, se reportan animales en adopción, negocios y mensajes
-- de chat. Lo que moderación quita se puede restaurar, y cada reporte guarda quién lo resolvió y cuándo (historial).
-- Un animal o un mensaje quitado no se borra: queda con la fecha en que se ocultó. Un negocio quitado pasa a «suspendida».
alter table animales add column oculto_en timestamptz;
alter table mensajes_chat add column oculto_en timestamptz;

alter table reportes add column animal_id uuid references animales on delete cascade;
alter table reportes add column pyme_id uuid references pymes on delete cascade;
alter table reportes add column mensaje_id uuid references mensajes_chat on delete cascade;
alter table reportes add column resuelto_en timestamptz;
alter table reportes add column resuelto_por uuid references usuarios on delete set null;

alter table reportes drop constraint reportes_objeto_tipo_check;
alter table reportes drop constraint reportes_estado_check;
alter table reportes drop constraint reportes_check;
alter table reportes add constraint reportes_objeto_tipo_check check (objeto_tipo in ('publicacion', 'comentario', 'animal', 'negocio', 'mensaje'));
alter table reportes add constraint reportes_estado_check check (estado in ('abierto', 'resuelto_ocultado', 'resuelto_mantenido', 'resuelto_restaurado'));
-- Un reporte apunta a un solo objeto, el que dice su tipo.
alter table reportes add constraint reportes_un_objeto check (
  num_nonnulls(publicacion_id, comentario_id, animal_id, pyme_id, mensaje_id) = 1
  and case objeto_tipo when 'publicacion' then publicacion_id is not null when 'comentario' then comentario_id is not null
    when 'animal' then animal_id is not null when 'negocio' then pyme_id is not null else mensaje_id is not null end
);
-- Los reportes ya resueltos conservan su estado; la fecha de resolución se desconoce.
create index reportes_resueltos_idx on reportes (resuelto_en desc) where estado <> 'abierto';
