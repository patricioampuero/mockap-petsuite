// Certificados con QR y adjuntos de la Ficha Única (mismas reglas que src/mock/certificados.ts y src/shared/certificados.ts).
// La verificación pública es una LISTA BLANCA; los adjuntos solo los descargan el tutor y las clínicas con acceso.
import {
  ADJUNTO_NO_ENCONTRADO, ADJUNTOS_COMPLETOS, anularCertificadoSchema, CERTIFICADO_NO_ENCONTRADO, CERTIFICADO_YA_ANULADO, certificadoPrivado,
  certificadoPublico, CODIGO_CERTIFICADO, contenidoCertificado, emitirCertificadoSchema, MAX_ADJUNTOS_POR_REGISTRO, nuevoCodigo, SIN_VACUNAS_CERTIFICADO,
  SOLO_CLINICA_EMISORA, type Adjunto, type CertificadoFila,
} from '../../src/shared/certificados'
import { archivoSchema, DOCUMENTO_INVALIDO, DOCUMENTO_PESADO, nombreArchivo, revisarDocumento, TIPOS_ARCHIVO } from '../../src/shared/documentos'
import { desdeBase64 } from '../../src/shared/imagenes'
import { auth } from './auth'
import { fail, idDe, now, on, parse, uid, una } from './core'
import { accesoFicha, clinicaConEscritura, registroPropio } from './ficha'

const CERT = 'id, codigo, tipo, clinica, veterinario, contenido, emitido_en, anulado_en, motivo_anulacion, pyme_id'
const ADJ = 'id, registro_id, nombre, mime, bytes, clinica, subido_en'

// ---------- Certificados ----------
// Lo emite la clínica con acceso de registro. Guarda una copia de los datos de hoy: editar la ficha no lo cambia.
on('POST', '/mascotas/:id/certificados', async req => {
  const [m, clinica] = await clinicaConEscritura(req)
  const d = parse(emitirCertificadoSchema, req.body)
  const contenido = contenidoCertificado(d.tipo, m, m.datos_clinicos, d.observaciones)
  if (d.tipo === 'vacunas' && !contenido.vacunas.length) return fail(422, SIN_VACUNAS_CERTIFICADO)
  const u = await auth(req)
  const fila = await una<CertificadoFila>(req.sql, `insert into certificados (id, codigo, mascota_id, pyme_id, clinica, veterinario, tipo, contenido, emitido_por, emitido_en)
    values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10) returning ${CERT}`,
  [uid(), nuevoCodigo(), m.id, clinica.id, clinica.nombre_comercial, u.nombre_visible, d.tipo, JSON.stringify(contenido), u.id, now()])
  return certificadoPrivado(fila!)
})

on('GET', '/mascotas/:id/certificados', async req => {
  const [, m] = await accesoFicha(req)
  return (await req.sql<CertificadoFila>(`select ${CERT} from certificados where mascota_id = $1 order by emitido_en desc`, [m.id])).map(certificadoPrivado)
})

// Anular no borra: la verificación pública muestra que el certificado ya no es válido.
on('POST', '/mascotas/:id/certificados/:cid/anular', async req => {
  const [m, clinica] = await clinicaConEscritura(req)
  const d = parse(anularCertificadoSchema, req.body)
  const c = await una<CertificadoFila>(req.sql, `select ${CERT} from certificados where id = $1 and mascota_id = $2 for update`, [idDe(req.params.cid), m.id])
  if (!c) return fail(404, CERTIFICADO_NO_ENCONTRADO)
  if (c.pyme_id !== clinica.id) return fail(403, SOLO_CLINICA_EMISORA)
  if (c.anulado_en) return fail(422, CERTIFICADO_YA_ANULADO)
  const fila = await una<CertificadoFila>(req.sql, `update certificados set anulado_en = $2, motivo_anulacion = $3 where id = $1 returning ${CERT}`, [c.id, now(), d.motivo])
  return certificadoPrivado(fila!)
})

// Verificación pública: cualquiera que escanee el QR del certificado. Sin sesión.
on('GET', '/certificados/:codigo', async req => {
  if (!CODIGO_CERTIFICADO.test(req.params.codigo)) return fail(404, CERTIFICADO_NO_ENCONTRADO)
  const c = await una<CertificadoFila>(req.sql, `select ${CERT} from certificados where codigo = $1`, [req.params.codigo])
  return c ? certificadoPublico(c) : fail(404, CERTIFICADO_NO_ENCONTRADO)
})

// ---------- Adjuntos ----------
// La clínica adjunta archivos a uno de sus registros vigentes (exámenes, informes, recetas). No se borran: quedan en la ficha.
on('POST', '/mascotas/:id/registros/:rid/adjuntos', async req => {
  const [m, clinica] = await clinicaConEscritura(req)
  registroPropio(m, clinica.id, req.params.rid)
  const d = parse(archivoSchema, req.body)
  if (!(TIPOS_ARCHIVO as readonly string[]).includes(d.mime)) return fail(400, DOCUMENTO_INVALIDO)
  const bytes = desdeBase64(d.datos)
  if (!bytes) return fail(400, DOCUMENTO_INVALIDO)
  const motivo = revisarDocumento(bytes, d.mime)
  if (motivo) return fail(motivo === DOCUMENTO_PESADO ? 413 : 400, motivo)
  const [{ n }] = await req.sql<{ n: number }>('select count(*)::int as n from adjuntos_clinicos where mascota_id = $1 and registro_id = $2', [m.id, req.params.rid])
  if (n >= MAX_ADJUNTOS_POR_REGISTRO) return fail(422, ADJUNTOS_COMPLETOS)
  const u = await auth(req)
  return una<Adjunto>(req.sql, `insert into adjuntos_clinicos (id, mascota_id, registro_id, pyme_id, clinica, nombre, mime, datos, bytes, subido_por, subido_en)
    values ($1, $2, $3, $4, $5, $6, $7, decode($8, 'base64'), $9, $10, $11) returning ${ADJ}`,
  [uid(), m.id, req.params.rid, clinica.id, clinica.nombre_comercial, nombreArchivo(d.nombre), d.mime, d.datos, bytes.length, u.id, now()])
})

on('GET', '/mascotas/:id/adjuntos', async req => {
  const [, m] = await accesoFicha(req)
  return req.sql<Adjunto>(`select ${ADJ} from adjuntos_clinicos where mascota_id = $1 order by subido_en`, [m.id])
})

on('GET', '/mascotas/:id/adjuntos/:aid/archivo', async req => {
  const [, m] = await accesoFicha(req)
  const a = await una<{ mime: string; nombre: string; datos: string }>(req.sql, `select mime, nombre, encode(datos, 'base64') as datos from adjuntos_clinicos where id = $1 and mascota_id = $2`, [idDe(req.params.aid), m.id])
  if (!a) return fail(404, ADJUNTO_NO_ENCONTRADO)
  return { __binario: true, privado: true, tipo: a.mime, base64: a.datos.replace(/\s/g, ''), nombre: a.nombre }
})
