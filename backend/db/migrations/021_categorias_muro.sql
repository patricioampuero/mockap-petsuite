-- Seis categorías comunitarias nuevas. Los tipos anteriores conservan sus reglas.
alter table publicaciones drop constraint publicaciones_tipo_check;
alter table publicaciones add constraint publicaciones_tipo_check check (tipo in (
  'extravio', 'encuentro', 'recomendacion', 'alerta', 'evento', 'adopcion',
  'pregunta', 'donacion', 'hogar_temporal', 'jornada_solidaria', 'momentos', 'general'
));
-- En las categorías libres la descripción puede estar vacía solo si hay foto.
alter table publicaciones add constraint publicaciones_libres_contenido check (
  tipo not in ('pregunta', 'donacion', 'hogar_temporal', 'jornada_solidaria', 'momentos', 'general')
  or length(btrim(texto)) > 0 or foto_url is not null
);
