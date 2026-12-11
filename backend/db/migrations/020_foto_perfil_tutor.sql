-- Foto opcional de la cuenta: el archivo permanece en imagenes, con su dueño y controles de subida.
-- Las cuentas existentes conservan sus iniciales hasta que el tutor elija una foto.
alter table usuarios add column foto_url text;
