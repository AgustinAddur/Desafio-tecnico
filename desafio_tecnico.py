import io

import numpy as np
import pandas as pd

# cargo en archivo csv
ARCHIVO_ENTRADA = "pulso_adopcion_crudo - pulso_adopcion_crudo.csv"
ARCHIVO_SALIDA = "pulso_adopcion_limpio.csv"


def cargar_csv_crudo(ruta: str) -> pd.DataFrame:
    """Elimino las comillas que envuelven cada línea del csv"""
    with open(ruta, "r", encoding="utf-8") as f:
        lineas_limpias = [linea.strip().strip('"') for linea in f if linea.strip()]
    return pd.read_csv(io.StringIO("\n".join(lineas_limpias)))


df_raw = cargar_csv_crudo(ARCHIVO_ENTRADA)
filas_iniciales = len(df_raw)


# 2. LIMPIEZA Y ESTANDARIZACIÓN

df = df_raw.copy()

# Elimino espacios en blanco al inicio y fin en todas las columnas de texto
cols_texto = df.select_dtypes(include="object").columns
for col in cols_texto:
    df[col] = df[col].astype(str).str.strip()

# Elimino registros duplicados (priorizando ID_Respuesta)
duplicados_eliminados = df.duplicated(subset=["ID_Respuesta"]).sum()
df = df.drop_duplicates(subset=["ID_Respuesta"], keep="first").reset_index(drop=True)


# Estandarizo fechas (soporta YYYY-MM-DD y DD/MM/YYYY)
def modificar_fecha(fecha_str: str):
    for fmt in ("%Y-%m-%d", "%d/%m/%Y"):
        try:
            return pd.to_datetime(fecha_str, format=fmt)
        except ValueError:
            continue
    return pd.NaT


df["Fecha"] = df["Fecha"].apply(modificar_fecha())

# Utilizo un diccionario para estandarizar tanto areas como sedes.
mapa_areas = {
    "ventas": "Ventas",
    "operaciones": "Operaciones",
    "finanzas": "Finanzas",
    "tecnologia": "Tecnología",
    "tecnología": "Tecnología",
    "rrhh": "RRHH",
}

mapa_sedes = {
    "buenos aires": "Buenos Aires",
    "cordoba": "Córdoba",
    "córdoba": "Córdoba",
    "remoto": "Remoto",
}

df["Area"] = df["Area"].str.lower().map(mapa_areas).fillna(df["Area"])
df["Sede"] = df["Sede"].str.lower().map(mapa_sedes).fillna(df["Sede"])

# Valido que todos los datos sean del tipo entero o decimal (reemplazar valores fuera de rango por NaN)
# Adopcion y Capacitacion utilizan la escala 1 a 5 | NPS_Plataforma: escala 0 a 10
df["Adopcion"] = pd.to_numeric(df["Adopcion"], errors="coerce")
df["Capacitacion"] = pd.to_numeric(df["Capacitacion"], errors="coerce")
df["NPS_Plataforma"] = pd.to_numeric(df["NPS_Plataforma"], errors="coerce")

fuera_rango_adopcion = ((df["Adopcion"] < 1) | (df["Adopcion"] > 5)).sum()
fuera_rango_capacitacion = ((df["Capacitacion"] < 1) | (df["Capacitacion"] > 5)).sum()
fuera_rango_nps = ((df["NPS_Plataforma"] < 0) | (df["NPS_Plataforma"] > 10)).sum()

df.loc[(df["Adopcion"] < 1) | (df["Adopcion"] > 5), "Adopcion"] = np.nan
df.loc[(df["Capacitacion"] < 1) | (df["Capacitacion"] > 5), "Capacitacion"] = np.nan
df.loc[(df["NPS_Plataforma"] < 0) | (df["NPS_Plataforma"] > 10), "NPS_Plataforma"] = (
    np.nan
)


# 3. COLUMNAS DERIVADAS PARA EL TABLERO
# Período mensual para gráficos de evolución temporal
df["Anio_Mes"] = df["Fecha"].dt.to_period("M").astype(str)


# Clasificación NPS estándar (0-6 Detractor, 7-8 Pasivo, 9-10 Promotor)
def clasificar_nps(puntaje):
    if pd.isna(puntaje):
        return np.nan
    elif puntaje >= 9:
        return "Promotor"
    elif puntaje >= 7:
        return "Pasivo"
    else:
        return "Detractor"


df["Categoria_NPS"] = df["NPS_Plataforma"].apply(clasificar_nps)

# Ordenar cronológicamente
df = df.sort_values(by=["Fecha", "ID_Respuesta"]).reset_index(drop=True)


# 4. EXPORTACIÓN Y REPORTE DE AUDITORÍA
df.to_csv(ARCHIVO_SALIDA, index=False, encoding="utf-8-sig")

print("=== REPORTE DE LIMPIEZA ===")
print(f"Filas iniciales: {filas_iniciales}")
print(f"Duplicados eliminados: {duplicados_eliminados}")
print(f"Filas finales válidas: {len(df)}")
print(
    f"Valores fuera de rango pasados a NaN -> Adopción: {fuera_rango_adopcion}, Capacitación: {fuera_rango_capacitacion}, NPS: {fuera_rango_nps}"
)
print(f"Áreas normalizadas: {sorted(df['Area'].unique())}")
print(f"Sedes normalizadas: {sorted(df['Sede'].unique())}")
print(f"Archivo guardado en: {ARCHIVO_SALIDA}")
