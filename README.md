## Aclaracion importante.
Aclaracion importante, este codigo originalmente fue pensado en python ya que es el lenguaje con el que tengo mas practica y mas afinidad, el codigo de javascript
lo realice convirtiendolo atravez de la herramienta Claude, creo que es importante esta aclaracion, ya que si bien conosco los fundamentos de js, no es el lenguaje 
con el que programa ni hice las practicas. Aclarado esto, viene la explicacion del codigo.

## 1. Limpieza de datos en Python

El archivo crudo (`pulso_adopcion_crudo.csv`) venía con 62 filas y varios problemas típicos de carga manual. El script se encarga de dejarlo listo en `pulso_adopcion_limpio.csv` (60 respuestas únicas):

- Lectura del archivo: cada fila venía encerrada entre comillas dobles, así que primero se limpian esas comillas para poder separar bien las 13 columnas.
- Duplicados: se eliminaron 2 registros repetidos (`R-003` y `R-018`) usando `ID_Respuesta`.
- Fechas y textos: se sacaron espacios de más, se unificaron las fechas que venían en dos formatos distintos (`YYYY-MM-DD` y `DD/MM/YYYY`) y se corrigieron nombres escritos de distintas formas en `Area` (como *ventas*, *OPERACIONES*, *Tecnologia*, *rrhh*) y en `Sede` (*cordoba*).
- Valores fuera de escala: en `Adopcion` había un `-1` (`R-027`) y en `Capacitacion` un `9` (`R-011`). En vez de borrar esas filas enteras y perder el resto de la información válida de esas personas (horas ahorradas, tickets y NPS), se pasaron solo esos puntajes a `NaN` para que no afecten los promedios.
- Columnas agregadas: se sumó `Anio_Mes` para poder graficar la evolución mensual sin ruido y `Categoria_NPS` (Promotor, Pasivo, Detractor) para simplificar el cálculo del NPS en el tablero.

## 2. Tablero en Power BI

Armé el informe en dos páginas usando medidas DAX para calcular Adopción Promedio, Capacitación Promedio, Horas Ahorradas Total, Tickets de Soporte Total y el NPS Score (`% Promotores - % Detractores`):

1. **Resumen:** muestra los KPIs generales arriba, filtros por mes, área, sede y módulo, la evolución mensual de adopción vs. tickets, el ranking por área, una matriz por módulo con formato condicional y la distribución de NPS.
2. **Hallazgos:** tiene la tabla de comentarios filtrable por área, módulo y categoría NPS (resaltando los casos con más tickets) acompañada de un resumen con las conclusiones principales.

para ejecutar el scipt:
pip install pandas numpy
python limpieza_datos.py
