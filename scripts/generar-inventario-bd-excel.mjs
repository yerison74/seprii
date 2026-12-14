/**
 * Genera un Excel con el inventario del esquema SEPRI
 * (supabase-schema-completo.sql + migraciones RRHH) para reorganizar la BD.
 *
 * Uso: node scripts/generar-inventario-bd-excel.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as XLSX from 'xlsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SQL_FILES = [
  'supabase-schema-completo.sql',
  'supabase-migracion-rrhh-colaboradores.sql',
  'supabase-migracion-rrhh-colaboradores-fecha-ingreso-salario.sql',
  'supabase-migracion-rrhh-colaboradores-completivo-salarial.sql',
  'supabase-migracion-rrhh-formacion-academica.sql',
  'supabase-migracion-rrhh-vacaciones.sql',
  'supabase-migracion-usuarios-app-correo.sql',
];

const MODULO_POR_TABLA = {
  usuarios_app: 'Acceso / Administración',
  area: 'Acceso / Administración',
  contratistas: 'Obras / Contratistas',
  obras: 'Obras / Contratistas',
  historial_estados: 'Obras / Contratistas',
  tramites: 'Seguimiento de trámite',
  movimientos_tramites: 'Seguimiento de trámite',
  historial_uploads: 'Seguimiento de trámite',
  tiempo_en_area: 'Seguimiento de trámite',
  notificaciones_tiempo: 'Seguimiento de trámite',
  notificacion_leida: 'Seguimiento de trámite',
  formulario_contratista: 'Solicitud contratista',
  movimientos_solicitud_contratista: 'Solicitud contratista',
  contratista_access_tokens: 'Solicitud contratista',
  documentos_tecnicos_obra: 'Gestión técnica de documento',
  movimiento_documentos_tecnicos_obra: 'Gestión técnica de documento',
  documento_tecnico_comentario: 'Gestión técnica de documento',
  contrato: 'Techado / Contratos',
  contrato_adenda: 'Techado / Contratos',
  adenda: 'Techado / Contratos',
  matriz_general: 'Techado / Contratos',
  rrhh_colaboradores: 'Recurso Humano',
  rrhh_formacion_academica: 'Recurso Humano',
  rrhh_vacaciones: 'Recurso Humano',
};

function leerSql() {
  return SQL_FILES.map((f) => {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) return '';
    return `-- ===== FILE: ${f} =====\n` + fs.readFileSync(p, 'utf8');
  }).join('\n\n');
}

function stripSqlNoise(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/--[^\n]*/g, '');
}

/** Extrae bloques CREATE TABLE IF NOT EXISTS public.X ( ... ); */
function parseCreateTables(sql) {
  const tables = new Map();
  const re =
    /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.([a-zA-Z0-9_]+)\s*\(([\s\S]*?)\)\s*;/gi;
  let m;
  while ((m = re.exec(sql))) {
    const name = m[1];
    const body = m[2];
    if (!tables.has(name)) {
      tables.set(name, { name, body, columns: [], constraints: [] });
    } else {
      // merge body if redefinition (prefer later)
      tables.set(name, { name, body, columns: [], constraints: [] });
    }
  }
  return tables;
}

function splitTableBody(body) {
  const parts = [];
  let cur = '';
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts.filter(Boolean);
}

function parseColumnLine(line) {
  const constraint =
    /^(CONSTRAINT|PRIMARY\s+KEY|UNIQUE|CHECK|FOREIGN\s+KEY)\b/i.test(line);
  if (constraint) {
    return { kind: 'constraint', raw: line.replace(/\s+/g, ' ').trim() };
  }

  const colMatch = line.match(
    /^([a-zA-Z_][a-zA-Z0-9_]*)\s+([\s\S]+)$/,
  );
  if (!colMatch) return { kind: 'other', raw: line };

  const name = colMatch[1];
  let rest = colMatch[2].replace(/\s+/g, ' ').trim();

  // type: until first keyword that isn't part of type
  let tipo = rest;
  let extras = '';
  const typeCut = rest.match(
    /^((?:double\s+precision|character\s+varying|timestamp(?:\s+with(?:out)?\s+time\s+zone)?|time(?:\s+with(?:out)?\s+time\s+zone)?|[a-zA-Z0-9_]+)(?:\s*\([^)]*\))?(?:\s*\[\])?(?:\s+NOT\s+NULL)?)/i,
  );
  // Better: extract type tokens then flags
  const typeTokens = rest.match(
    /^([a-zA-Z0-9_]+(?:\s+[a-zA-Z0-9_]+)?(?:\([^)]*\))?(?:\[\])?)/i,
  );
  if (typeTokens) {
    tipo = typeTokens[1].trim();
    extras = rest.slice(typeTokens[0].length).trim();
  }

  const notNull = /\bNOT\s+NULL\b/i.test(rest);
  const pk = /\bPRIMARY\s+KEY\b/i.test(rest);
  const unique = /\bUNIQUE\b/i.test(rest) && !/\bREFERENCES\b/i.test(rest);
  const defMatch = rest.match(/\bDEFAULT\s+((?:[^,]+))/i);
  let defaultVal = defMatch ? defMatch[1].trim() : '';
  // trim trailing constraint words from default
  defaultVal = defaultVal
    .replace(/\b(NOT\s+NULL|NULL|PRIMARY\s+KEY|UNIQUE|CHECK\b.*|REFERENCES\b.*)$/i, '')
    .trim();

  let fkTabla = '';
  let fkColumna = '';
  let onDelete = '';
  const fk = rest.match(
    /REFERENCES\s+public\.([a-zA-Z0-9_]+)\s*\(\s*([a-zA-Z0-9_]+)\s*\)(?:\s+ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT|NO\s+ACTION))?/i,
  );
  if (fk) {
    fkTabla = fk[1];
    fkColumna = fk[2];
    onDelete = (fk[3] || '').replace(/\s+/g, ' ');
  }

  const checkMatch = rest.match(/CHECK\s*\((.+)\)\s*$/i);
  const check = checkMatch ? checkMatch[1].trim() : '';

  return {
    kind: 'column',
    name,
    tipo,
    notNull,
    pk,
    unique,
    defaultVal,
    fkTabla,
    fkColumna,
    onDelete,
    check,
    extras,
    raw: line.replace(/\s+/g, ' ').trim(),
  };
}

function parseAlterAddColumns(sql, tables) {
  const re =
    /ALTER\s+TABLE\s+public\.([a-zA-Z0-9_]+)\s+([\s\S]*?);/gi;
  let m;
  while ((m = re.exec(sql))) {
    const table = m[1];
    const clause = m[2];
    if (!/ADD\s+COLUMN/i.test(clause)) continue;
    if (!tables.has(table)) {
      tables.set(table, { name: table, body: '', columns: [], constraints: [] });
    }
    const adds = clause.split(/ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS/i).slice(1);
    for (const add of adds) {
      const line = add.replace(/^[\s,]+/, '').trim();
      // stop at next ADD or end
      const clean = line.split(/,\s*(?=ADD\s+COLUMN)/i)[0].trim();
      const parsed = parseColumnLine(clean.replace(/,$/, '').trim());
      if (parsed.kind === 'column') {
        const t = tables.get(table);
        if (!t.columns.find((c) => c.name === parsed.name)) {
          t.columns.push(parsed);
        } else {
          // enrich existing
          const idx = t.columns.findIndex((c) => c.name === parsed.name);
          t.columns[idx] = { ...t.columns[idx], ...parsed };
        }
      }
    }
  }
}

function parseIndexes(sql) {
  const indexes = [];
  const re =
    /CREATE\s+(UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_]+)\s+ON\s+public\.([a-zA-Z0-9_]+)\s*(?:USING\s+[a-zA-Z0-9_]+\s*)?\(([\s\S]*?)\)(?:\s+WHERE\s+([\s\S]*?))?\s*;/gi;
  let m;
  while ((m = re.exec(sql))) {
    indexes.push({
      unico: Boolean(m[1]),
      nombre: m[2],
      tabla: m[3],
      columnas: m[4].replace(/\s+/g, ' ').trim(),
      where: (m[5] || '').replace(/\s+/g, ' ').trim(),
    });
  }
  return indexes;
}

function parseComments(sql) {
  const comments = [];
  const reTable =
    /COMMENT\s+ON\s+TABLE\s+public\.([a-zA-Z0-9_]+)\s+IS\s+'((?:[^']|'')*)'\s*;/gi;
  const reCol =
    /COMMENT\s+ON\s+COLUMN\s+public\.([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\s+IS\s+'((?:[^']|'')*)'\s*;/gi;
  let m;
  while ((m = reTable.exec(sql))) {
    comments.push({
      tipo: 'tabla',
      tabla: m[1],
      columna: '',
      comentario: m[2].replace(/''/g, "'"),
    });
  }
  while ((m = reCol.exec(sql))) {
    comments.push({
      tipo: 'columna',
      tabla: m[1],
      columna: m[2],
      comentario: m[3].replace(/''/g, "'"),
    });
  }
  return comments;
}

function buildWorkbook() {
  const raw = leerSql();
  const sql = stripSqlNoise(raw);
  const tablesMap = parseCreateTables(sql);

  for (const t of tablesMap.values()) {
    const parts = splitTableBody(t.body);
    for (const part of parts) {
      const parsed = parseColumnLine(part);
      if (parsed.kind === 'column') t.columns.push(parsed);
      else if (parsed.kind === 'constraint') t.constraints.push(parsed.raw);
    }
  }

  parseAlterAddColumns(sql, tablesMap);
  const indexes = parseIndexes(sql);
  const comments = parseComments(raw); // keep quotes from original

  const commentByCol = new Map();
  const commentByTable = new Map();
  for (const c of comments) {
    if (c.tipo === 'tabla') commentByTable.set(c.tabla, c.comentario);
    else commentByCol.set(`${c.tabla}.${c.columna}`, c.comentario);
  }

  // ----- Hoja: Tablas -----
  const tablasRows = [
    [
      'Módulo',
      'Tabla',
      'Núm. columnas',
      'Descripción / comentario',
      'Notas para reorganizar',
      '¿Mantener?',
      '¿Renombrar a?',
      '¿Fusionar con?',
      'Prioridad',
    ],
  ];
  const sortedTables = Array.from(tablesMap.keys()).sort();
  for (const name of sortedTables) {
    const t = tablesMap.get(name);
    tablasRows.push([
      MODULO_POR_TABLA[name] || 'Otro',
      name,
      t.columns.length,
      commentByTable.get(name) || '',
      '',
      'Sí',
      '',
      '',
      '',
    ]);
  }

  // ----- Hoja: Columnas -----
  const colRows = [
    [
      'Módulo',
      'Tabla',
      'Columna',
      'Tipo',
      'NOT NULL',
      'PK',
      'UNIQUE',
      'Default',
      'FK → tabla',
      'FK → columna',
      'ON DELETE',
      'CHECK',
      'Comentario',
      '¿Mantener?',
      '¿Renombrar a?',
      'Notas',
    ],
  ];
  for (const name of sortedTables) {
    const t = tablesMap.get(name);
    for (const c of t.columns) {
      colRows.push([
        MODULO_POR_TABLA[name] || 'Otro',
        name,
        c.name,
        c.tipo,
        c.notNull || c.pk ? 'Sí' : 'No',
        c.pk ? 'Sí' : '',
        c.unique ? 'Sí' : '',
        c.defaultVal || '',
        c.fkTabla || '',
        c.fkColumna || '',
        c.onDelete || '',
        c.check || '',
        commentByCol.get(`${name}.${c.name}`) || '',
        'Sí',
        '',
        '',
      ]);
    }
  }

  // ----- Hoja: Relaciones -----
  const relRows = [
    [
      'Tabla origen',
      'Columna origen',
      'Tabla destino',
      'Columna destino',
      'ON DELETE',
      'Módulo origen',
      'Módulo destino',
      'Notas',
    ],
  ];
  for (const name of sortedTables) {
    const t = tablesMap.get(name);
    for (const c of t.columns) {
      if (c.fkTabla) {
        relRows.push([
          name,
          c.name,
          c.fkTabla,
          c.fkColumna,
          c.onDelete || '',
          MODULO_POR_TABLA[name] || 'Otro',
          MODULO_POR_TABLA[c.fkTabla] || 'Otro',
          '',
        ]);
      }
    }
  }

  // ----- Hoja: Índices -----
  const idxRows = [['Único', 'Nombre índice', 'Tabla', 'Columnas', 'WHERE', 'Notas']];
  for (const ix of indexes) {
    idxRows.push([
      ix.unico ? 'Sí' : 'No',
      ix.nombre,
      ix.tabla,
      ix.columnas,
      ix.where,
      '',
    ]);
  }

  // ----- Hoja: Constraints -----
  const consRows = [['Tabla', 'Constraint / definición', 'Notas']];
  for (const name of sortedTables) {
    const t = tablesMap.get(name);
    for (const cons of t.constraints) {
      consRows.push([name, cons, '']);
    }
  }

  // ----- Hoja: Guía -----
  const guiaRows = [
    ['Campo', 'Detalle'],
    ['Proyecto', 'SEPRI'],
    ['Fuente', SQL_FILES.join(' + ')],
    ['Generado', new Date().toISOString()],
    [
      'Uso',
      'Usa las hojas Tablas / Columnas / Relaciones para marcar qué mantener, renombrar, fusionar o eliminar al reorganizar la BD.',
    ],
    [
      'Columnas editables sugeridas',
      '¿Mantener?, ¿Renombrar a?, ¿Fusionar con?, Prioridad, Notas',
    ],
    [
      'Módulos detectados',
      Array.from(new Set(Object.values(MODULO_POR_TABLA))).sort().join(' | '),
    ],
    [
      'Nota RRHH',
      'Las tablas rrhh_* y columnas recientes (correo, salario, formación) vienen de migraciones posteriores al schema completo.',
    ],
    [
      'Nota legado',
      'obras.contrato (texto) es legado; preferir obras.contrato_id → contrato(id).',
    ],
  ];

  const wb = XLSX.utils.book_new();
  const add = (name, rows, widths) => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = widths.map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };

  add('Guía', guiaRows, [28, 90]);
  add('Tablas', tablasRows, [28, 36, 12, 40, 30, 12, 18, 18, 12]);
  add('Columnas', colRows, [
    26, 32, 28, 22, 10, 6, 8, 22, 24, 14, 12, 28, 36, 12, 18, 24,
  ]);
  add('Relaciones', relRows, [32, 22, 32, 16, 12, 26, 26, 30]);
  add('Índices', idxRows, [8, 40, 32, 40, 30, 24]);
  add('Constraints', consRows, [32, 80, 30]);

  const outName = `SEPRI-inventario-base-datos-${new Date()
    .toISOString()
    .slice(0, 10)}.xlsx`;
  const outPath = path.join(ROOT, outName);
  XLSX.writeFile(wb, outPath);

  return {
    outPath,
    tablas: sortedTables.length,
    columnas: colRows.length - 1,
    relaciones: relRows.length - 1,
    indices: idxRows.length - 1,
  };
}

const result = buildWorkbook();
console.log(JSON.stringify(result, null, 2));
