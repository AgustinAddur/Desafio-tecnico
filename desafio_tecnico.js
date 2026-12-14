// Desafío técnico: limpieza del CSV "Pulso de Adopción" (versión Node.js, sin dependencias)
// Uso: node desafio_tecnico.js
const fs = require("fs");

const ARCHIVO_ENTRADA = "pulso_adopcion_crudo - pulso_adopcion_crudo.csv";
const ARCHIVO_SALIDA = "pulso_adopcion_limpio.csv";

// ---------- Utilidades de CSV ----------

// Parser CSV simple: soporta campos entre comillas, comillas escapadas ("") y comas dentro de campos
function parsearCSV(texto) {
  const filas = [];
  let fila = [];
  let campo = "";
  let enComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (enComillas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') {
        enComillas = false;
      } else {
        campo += c;
      }
    } else if (c === '"') {
      enComillas = true;
    } else if (c === ",") {
      fila.push(campo);
      campo = "";
    } else if (c === "\n") {
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else if (c !== "\r") {
      campo += c;
    }
  }
  if (campo !== "" || fila.length > 0) {
    fila.push(campo);
    filas.push(fila);
  }
  return filas;
}

function escaparCampo(valor) {
  if (valor === null || valor === undefined) return "";
  const s = String(valor);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Elimino las comillas que envuelven cada línea del csv
function cargarCSVCrudo(ruta) {
  const lineas = fs
    .readFileSync(ruta, "utf-8")
    .split("\n")
    .map((l) => l.trim().replace(/^"|"$/g, ""))
    .filter((l) => l.length > 0);

  const filas = parsearCSV(lineas.join("\n"));
  const columnas = filas[0].map((c) => c.trim());
  const registros = filas.slice(1).map((fila) => {
    const obj = {};
    columnas.forEach((col, i) => {
      obj[col] = fila[i] !== undefined ? fila[i] : "";
    });
    return obj;
  });
  return { columnas, registros };
}

// ---------- Carga ----------

const { columnas, registros } = cargarCSVCrudo(ARCHIVO_ENTRADA);
const filasIniciales = registros.length;

// ---------- 2. LIMPIEZA Y ESTANDARIZACIÓN ----------

// Elimino espacios en blanco al inicio y fin en todas las columnas de texto
let df = registros.map((r) => {
  const limpio = {};
  for (const col of columnas) limpio[col] = String(r[col]).trim();
  return limpio;
});

// Elimino registros duplicados (priorizando ID_Respuesta, me quedo con el primero)
const idsVistos = new Set();
df = df.filter((r) => {
  if (idsVistos.has(r.ID_Respuesta)) return false;
  idsVistos.add(r.ID_Respuesta);
  return true;
});
const duplicadosEliminados = filasIniciales - df.length;

// Estandarizo fechas (soporta YYYY-MM-DD y DD/MM/YYYY). Devuelve "YYYY-MM-DD" o null
function modificarFecha(fechaStr) {
  let anio, mes, dia;
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaStr);
  if (m) {
    [, anio, mes, dia] = m;
  } else {
    m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(fechaStr);
    if (!m) return null;
    [, dia, mes, anio] = m;
  }
  const y = Number(anio);
  const mo = Number(mes);
  const d = Number(dia);
  const f = new Date(Date.UTC(y, mo - 1, d));
  // Valido que la fecha exista realmente (ej: descarta 31/02)
  if (f.getUTCFullYear() !== y || f.getUTCMonth() !== mo - 1 || f.getUTCDate() !== d) {
    return null;
  }
  return `${anio}-${mes}-${dia}`;
}

df.forEach((r) => {
  r.Fecha = modificarFecha(r.Fecha);
});

// Diccionarios para estandarizar áreas y sedes
const mapaAreas = {
  ventas: "Ventas",
  operaciones: "Operaciones",
  finanzas: "Finanzas",
  tecnologia: "Tecnología",
  tecnología: "Tecnología",
  rrhh: "RRHH",
};

const mapaSedes = {
  "buenos aires": "Buenos Aires",
  cordoba: "Córdoba",
  córdoba: "Córdoba",
  remoto: "Remoto",
};

df.forEach((r) => {
  r.Area = mapaAreas[r.Area.toLowerCase()] ?? r.Area;
  r.Sede = mapaSedes[r.Sede.toLowerCase()] ?? r.Sede;
});

// Valido que los datos sean numéricos y estén en rango (si no, pasan a null)
// Adopcion y Capacitacion: escala 1 a 5 | NPS_Plataforma: escala 0 a 10
function aNumero(valor) {
  if (valor === null || valor === undefined || String(valor).trim() === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

const reglas = [
  { col: "Adopcion", min: 1, max: 5 },
  { col: "Capacitacion", min: 1, max: 5 },
  { col: "NPS_Plataforma", min: 0, max: 10 },
];

const fueraDeRango = {};
for (const { col, min, max } of reglas) {
  fueraDeRango[col] = 0;
  df.forEach((r) => {
    const n = aNumero(r[col]);
    if (n !== null && (n < min || n > max)) {
      fueraDeRango[col]++;
      r[col] = null;
    } else {
      r[col] = n;
    }
  });
}

// ---------- 3. COLUMNAS DERIVADAS PARA EL TABLERO ----------

// Período mensual para gráficos de evolución temporal
df.forEach((r) => {
  r.Anio_Mes = r.Fecha ? r.Fecha.slice(0, 7) : null;
});

// Clasificación NPS estándar (0-6 Detractor, 7-8 Pasivo, 9-10 Promotor)
function clasificarNPS(puntaje) {
  if (puntaje === null) return null;
  if (puntaje >= 9) return "Promotor";
  if (puntaje >= 7) return "Pasivo";
  return "Detractor";
}

df.forEach((r) => {
  r.Categoria_NPS = clasificarNPS(r.NPS_Plataforma);
});

// Ordenar cronológicamente (fechas nulas al final), desempate por ID_Respuesta
function compararIds(a, b) {
  const na = Number(a);
  const nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  return String(a).localeCompare(String(b));
}

df.sort((a, b) => {
  if (a.Fecha !== b.Fecha) {
    if (a.Fecha === null) return 1;
    if (b.Fecha === null) return -1;
    return a.Fecha < b.Fecha ? -1 : 1;
  }
  return compararIds(a.ID_Respuesta, b.ID_Respuesta);
});

// ---------- 4. EXPORTACIÓN Y REPORTE DE AUDITORÍA ----------

const columnasSalida = [...columnas, "Anio_Mes", "Categoria_NPS"];
const lineasSalida = [
  columnasSalida.map(escaparCampo).join(","),
  ...df.map((r) => columnasSalida.map((c) => escaparCampo(r[c])).join(",")),
];
// "\ufeff" = BOM, equivalente a encoding="utf-8-sig" de pandas
fs.writeFileSync(ARCHIVO_SALIDA, "\ufeff" + lineasSalida.join("\n") + "\n", "utf-8");

const unicosOrdenados = (col) => [...new Set(df.map((r) => r[col]))].sort();

console.log("=== REPORTE DE LIMPIEZA ===");
console.log(`Filas iniciales: ${filasIniciales}`);
console.log(`Duplicados eliminados: ${duplicadosEliminados}`);
console.log(`Filas finales válidas: ${df.length}`);
console.log(
  `Valores fuera de rango pasados a null -> Adopción: ${fueraDeRango.Adopcion}, Capacitación: ${fueraDeRango.Capacitacion}, NPS: ${fueraDeRango.NPS_Plataforma}`
);
console.log("Áreas normalizadas:", unicosOrdenados("Area"));
console.log("Sedes normalizadas:", unicosOrdenados("Sede"));
console.log(`Archivo guardado en: ${ARCHIVO_SALIDA}`);