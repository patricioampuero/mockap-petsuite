// Certificados con QR y adjuntos de la Ficha Única (mismas reglas que backend/api/certificados.ts y src/shared/certificados.ts).
import { z } from 'zod'
import type { Session } from '../shared/api'
import type { Rol } from '../shared/permissions'
import {
  ADJUNTO_NO_ENCONTRADO, ADJUNTOS_COMPLETOS, anularCertificadoSchema, CERTIFICADO_NO_ENCONTRADO, CERTIFICADO_YA_ANULADO, certificadoPrivado,
  certificadoPublico, CODIGO_CERTIFICADO, contenidoCertificado, emitirCertificadoSchema, MAX_ADJUNTOS_POR_REGISTRO, nuevoCodigo, SIN_VACUNAS_CERTIFICADO,
  SOLO_CLINICA_EMISORA, type Adjunto,
} from '../shared/certificados'
import { archivoSchema, DOCUMENTO_INVALIDO, DOCUMENTO_PESADO, DOCUMENTO_SIN_ARCHIVO_DEMO, MAX_BYTES_DOCUMENTO_DEMO, nombreArchivo, revisarDocumento, TIPOS_ARCHIVO } from '../shared/documentos'
import { desdeBase64 } from '../shared/imagenes'
import { db, now, uid, type AdjuntoRow, type CertificadoRow, type MascotaRow, type Pyme, type Usuario } from './db'

type Req = { params: Record<string, string>; query: URLSearchParams; body: unknown; session: Session | null }
type Ctx = {
  on: (method: string, path: string, h: (req: Req) => unknown) => void
  auth: (req: Req, ...roles: Rol[]) => Usuario
  parse: <T extends z.ZodType>(schema: T, body: unknown) => z.infer<T>
  fail: (status: number, message: string) => never
  accesoFicha: (req: Req) => [Usuario, MascotaRow, 'lectura' | 'escritura']
  clinicaConEscritura: (req: Req) => [MascotaRow, Pyme]
  registroPropio: (m: MascotaRow, clinica: Pyme, rid: string) => unknown
}

const vistaAdjunto = ({ id, registro_id, nombre, mime, bytes, clinica, subido_en }: AdjuntoRow): Adjunto => ({ id, registro_id, nombre, mime, bytes, clinica, subido_en })
const porEmision = (a: CertificadoRow, b: CertificadoRow) => b.emitido_en.localeCompare(a.emitido_en)

export function registerCertificadosRoutes({ on, auth, parse, fail, accesoFicha, clinicaConEscritura, registroPropio }: Ctx) {
  // ---------- Certificados ----------
  on('POST', '/mascotas/:id/certificados', req => {
    const [m, clinica] = clinicaConEscritura(req)
    const d = parse(emitirCertificadoSchema, req.body)
    const contenido = contenidoCertificado(d.tipo, m, m.datos_clinicos, d.observaciones)
    if (d.tipo === 'vacunas' && !contenido.vacunas.length) return fail(422, SIN_VACUNAS_CERTIFICADO)
    const u = auth(req)
    const c: CertificadoRow = {
      id: uid(), codigo: nuevoCodigo(), mascota_id: m.id, pyme_id: clinica.id, clinica: clinica.nombre_comercial, veterinario: u.nombre_visible, tipo: d.tipo,
      contenido: structuredClone(contenido), emitido_por: u.id, emitido_en: now(), anulado_en: null, motivo_anulacion: null,
    }
    db.certificados.push(c)
    return certificadoPrivado(c)
  })

  on('GET', '/mascotas/:id/certificados', req => {
    const [, m] = accesoFicha(req)
    return db.certificados.filter(c => c.mascota_id === m.id).sort(porEmision).map(certificadoPrivado)
  })

  // Anular no borra: la verificación pública muestra que el certificado ya no es válido.
  on('POST', '/mascotas/:id/certificados/:cid/anular', req => {
    const [m, clinica] = clinicaConEscritura(req)
    const d = parse(anularCertificadoSchema, req.body)
    const c = db.certificados.find(x => x.id === req.params.cid && x.mascota_id === m.id)
    if (!c) return fail(404, CERTIFICADO_NO_ENCONTRADO)
    if (c.pyme_id !== clinica.id) return fail(403, SOLO_CLINICA_EMISORA)
    if (c.anulado_en) return fail(422, CERTIFICADO_YA_ANULADO)
    Object.assign(c, { anulado_en: now(), motivo_anulacion: d.motivo })
    return certificadoPrivado(c)
  })

  // Verificación pública: cualquiera que escanee el QR del certificado. Sin sesión.
  on('GET', '/certificados/:codigo', req => {
    const c = CODIGO_CERTIFICADO.test(req.params.codigo) && db.certificados.find(x => x.codigo === req.params.codigo)
    return c ? certificadoPublico(c) : fail(404, CERTIFICADO_NO_ENCONTRADO)
  })

  // ---------- Adjuntos ----------
  on('POST', '/mascotas/:id/registros/:rid/adjuntos', req => {
    const [m, clinica] = clinicaConEscritura(req)
    registroPropio(m, clinica, req.params.rid)
    const d = parse(archivoSchema, req.body)
    if (!(TIPOS_ARCHIVO as readonly string[]).includes(d.mime)) return fail(400, DOCUMENTO_INVALIDO)
    const bytes = desdeBase64(d.datos)
    if (!bytes) return fail(400, DOCUMENTO_INVALIDO)
    const motivo = revisarDocumento(bytes, d.mime)
    if (motivo) return fail(motivo === DOCUMENTO_PESADO ? 413 : 400, motivo)
    if (db.adjuntos_clinicos.filter(a => a.mascota_id === m.id && a.registro_id === req.params.rid).length >= MAX_ADJUNTOS_POR_REGISTRO) return fail(422, ADJUNTOS_COMPLETOS)
    const u = auth(req)
    const a: AdjuntoRow = {
      id: uid(), mascota_id: m.id, registro_id: req.params.rid, pyme_id: clinica.id, clinica: clinica.nombre_comercial, nombre: nombreArchivo(d.nombre), mime: d.mime,
      bytes: bytes.length, subido_en: now(), subido_por: u.id, datos: bytes.length <= MAX_BYTES_DOCUMENTO_DEMO ? d.datos : null,
    }
    db.adjuntos_clinicos.push(a)
    return vistaAdjunto(a)
  })

  on('GET', '/mascotas/:id/adjuntos', req => {
    const [, m] = accesoFicha(req)
    return db.adjuntos_clinicos.filter(a => a.mascota_id === m.id).sort((a, b) => a.subido_en.localeCompare(b.subido_en)).map(vistaAdjunto)
  })

  on('GET', '/mascotas/:id/adjuntos/:aid/archivo', req => {
    const [, m] = accesoFicha(req)
    const a = db.adjuntos_clinicos.find(x => x.id === req.params.aid && x.mascota_id === m.id)
    if (!a) return fail(404, ADJUNTO_NO_ENCONTRADO)
    return a.datos ? { __binario: true, privado: true, tipo: a.mime, base64: a.datos, nombre: a.nombre } : fail(404, DOCUMENTO_SIN_ARCHIVO_DEMO)
  })
}
