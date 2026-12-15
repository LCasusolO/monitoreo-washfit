# Reporte de Extracción de Datos WASH FIT (OPS/OMS)

- **Fecha de generación:** 2026-12-15 02:22 UTC
- **Archivos PDF analizados en `BASE/`:** 39
- **Establecimientos únicos incorporados en `data/washfit_seed.json`:** 39
- **Cobertura geoespacial GPS:** 39/39 (100% · 35 desde texto PDF, 3 geocodificados/verificados visualmente, 1 corregido)
- **Cumplimiento global promedio:** 80.0%
- **Cobertura promedio de indicadores:** 91.2%
- **Total de indicadores (Paso 2) extraídos:** 3475
- **Total de riesgos evaluados (Paso 3) extraídos:** 1066
- **Total de acciones de mejora (Paso 4) extraídas:** 789
- **Presupuesto total estimado en planes de mejora (USD):** $6,992,579.78
- **Total de registros de monitoreo (Paso 5) extraídos:** 851

## 1. Distribución por País

| País (ISO-3) | Establecimientos | Cumplimiento Promedio | Cobertura Promedio | Acciones | Riesgos |
|---|---:|---:|---:|---:|---:|
| Argentina (ARG) | 1 | 80.0% | 92.0% | 0 | 0 |
| Bolivia (BOL) | 2 | 72.5% | 91.5% | 64 | 60 |
| El Salvador (SLV) | 1 | 92.0% | 83.0% | 7 | 8 |
| Guatemala (GTM) | 2 | 59.5% | 81.5% | 15 | 95 |
| Honduras (HND) | 2 | 67.0% | 80.0% | 57 | 57 |
| México (MEX) | 30 | 81.9% | 92.8% | 630 | 832 |
| Perú (PER) | 1 | 93.0% | 92.0% | 16 | 14 |

## 2. Decisiones sobre Duplicados y Casos Especiales

### 2.1 Verificación de posibles duplicados (`MEX-Hospital_mujer.pdf` vs `MEX-Hospital_mujer 13nov2026.pdf`)
- **Resultado:** **NO son duplicados**. Al inspeccionar Paso 1, coordenadas y equipos implementadores se comprobó que corresponden a dos hospitales distintos en estados diferentes de México:
  - `MEX-Hospital_mujer.pdf`: **Hospital de la Mujer — Culiacán, Sinaloa** (Evaluación 20/10/2026, Generado 30/10/2026, Cumplimiento 90%).
  - `MEX-Hospital_mujer 13nov2026.pdf`: **Hospital de la Mujer — Tepic, Nayarit** (Evaluación 20/10/2026, Generado 13/11/2026, Cumplimiento 88%).
- Ambos establecimientos se conservaron con IDs diferenciados por región (`mex-hospital-de-la-mujer` y `mex-hospital-de-la-mujer-culiacan`).
- No se detectaron otros establecimientos duplicados entre los 39 archivos PDF.

### 2.2 Archivos especiales tratados
1. **`ARG-Hospital_central_emergencia.pdf`** (Hospital Central de Emergencia, Formosa, Argentina — 42 páginas): El PDF utiliza fuentes CID embebidas sin tabla `ToUnicode` CMap, por lo que tanto `pypdf` como `PyMuPDF` devuelven códigos de glifo no legibles. Se renderizaron las páginas clave (p. 1 y pp. 41–42) para extraer con precisión los datos de Paso 1, equipo implementador, cobertura (87/95 = 92%), cumplimiento global (80%, *Mejora Avanzada*) y los 7 dominios. Las tablas detalladas de Pasos 2–5 quedan vacías hasta disponer del PDF con capa de texto Unicode.
2. **`CEDULA WASH-FIT 261026 ACTUALIZADO.pdf`** (H.B.C. Manuel Velasco Suárez Acala, Chiapas, México — 44 páginas): No es una cédula en blanco, sino el reporte completo de un establecimiento impreso como imágenes rasterizadas (0 caracteres de texto embebido). Se extrajeron mediante verificación visual de páginas renderizadas (p. 1 y pp. 43–44) los datos de Paso 1, equipo, cobertura (92/92 = 100%), cumplimiento global (58%, *Requiere Mejoras Prioritarias*) y los 7 dominios.
3. **`Mx - HOSPITAL GENERAL DE CD. MANTE.pdf`** (Hospital General de Cd. Mante IMSS-Bienestar, Tamaulipas, México — 34 páginas): El archivo PDF fue truncado al imprimirse y finaliza en la página 34 (mitad del Paso 3), sin páginas de Paso 4, Paso 5 ni Resumen. Dado que el Paso 2 está completo, el script calculó automáticamente los puntajes por dominio, cobertura y cumplimiento global aplicando la fórmula oficial WASH FIT (`Cumple = 2`, `Parcial = 1`, `No cumple = 0`, `No aplica` excluido).

### 2.3 Normalización de plantillas y dominios
- Se detectaron dos versiones de la plantilla web `wash-fit-full.vercel.app`: versión anterior (`Paso 6: Resumen`, 9 columnas en Paso 4 con `Plazo`, dominios *Limpieza Hospitalaria*, *Energía*, *Gestión y Administración*) y versión actualizada (`Resumen`, 10 columnas en Paso 4 con `Fecha de inicio` y `Fecha de finalización`, dominios *Limpieza ambiental*, *Energía y medio ambiente*, *Gestión y personal*).
- Todos los dominios se normalizaron a los 7 nombres canónicos de `WASHFIT_DOMAINS` en `src/lib/types.ts`.
- En Paso 4 se filtraron las filas vacías autogeneradas sin acción definida (`Acción = —`) y se soportaron múltiples sub-acciones por indicador.

### 2.4 Cobertura y validación geoespacial GPS (39/39 establecimientos)
- **35 establecimientos (`gpsSource: "pdf"`)**: coordenadas extraídas directamente de Paso 1 (`Coordenadas: lat, lng`) con soporte para longitudes de 3 dígitos (ej. `-109.955057`, `-115.475614`, `-117.055252`) y validadas dentro de los límites geográficos de cada país.
- **1 establecimiento corregido (`gpsSource: "corrected"`)**: `HND-Cis_carrizal con el plan de mejora.pdf` (CIS El Carrizal, Tegucigalpa) registraba `35.942188, -91.537944` (fuera de Honduras); se corrigió a `14.1078, -87.2422` (Col. El Carrizal / Centeno, Comayagüela, Tegucigalpa) conservando el valor original en `gpsNote`.
- **3 establecimientos geocodificados / verificados (`gpsSource: "geocoded"`)**:
  - `ARG-Hospital_central_emergencia.pdf`: `-26.188696, -58.168402` (Formosa, Argentina — leído visualmente de p. 1).
  - `CEDULA WASH-FIT 261026 ACTUALIZADO.pdf` (H.B.C. Manuel Velasco Suárez Acala): `16.556677, -92.814857` (Acala, Chiapas — leído visualmente de p. 1).
  - `MEX-Hospital_materno_infantil_magdalena_contreras.pdf`: `19.319575, -99.238935` (Av. Luis Cabrera 619, San Jerónimo Lídice, La Magdalena Contreras, CDMX — el PDF indicaba *Sin registrar*).

## 3. Inventario Detallado de los 39 Establecimientos

| # | País | Establecimiento | GPS (lat, lng) | Fuente GPS | Cobertura | Cumplimiento | Valoración | Ind (P2) | Riesgos (P3) | Acciones (P4) | Monit (P5) | Archivo |
|---:|---|---|---|---|---:|---:|---|---:|---:|---:|---:|---|
| 1 | ARG | HOSPITAL CENTRAL DE EMERGENCIA | `-26.18870, -58.16840` | geocoded | 92% (87/95) | 80% | Mejora Avanzada | 0 | 0 | 0 | 0 | `ARG-Hospital_central_emergencia.pdf` |
| 2 | BOL | CENTRO DE SALUD CON INTERNACIONALIZACIÓN CENTRAL | `-14.83215, -64.90456` | pdf | 89% (78/88) | 54% | Requiere Mejoras Prioritarias | 88 | 50 | 54 | 47 | `BOL-Centro_salud_con_internacionalizacion_central.pdf` |
| 3 | BOL | HOSPITAL MATERNO INFANTIL BOLIVIANO JAPONES Dr. JESUS VARGAS AQUIM | `-14.82114, -64.89600` | pdf | 94% (89/95) | 91% | Mejora Avanzada | 95 | 10 | 10 | 10 | `BOL-Hospital Materno Infantil presentacion.pdf` |
| 4 | GTM | Centro de Salud de zona 11 | `15.70766, -90.79102` | pdf | 82% (78/95) | 53% | Requiere Mejoras Prioritarias | 95 | 50 | 0 | 0 | `GTM-Centro_salud_zona_11_entrega final.pdf` |
| 5 | GTM | CENTRO DE SALUD ZONA UNO | `14.63400, -90.51076` | pdf | 81% (77/95) | 66% | En Proceso de Mejora | 95 | 45 | 15 | 41 | `GTM-Centro_salud_zona_uno 30-10-2026.pdf` |
| 6 | HND | CIS Dr. Odilón Renderos (Villa Adela) | `14.08569, -87.21117` | pdf | 83% (73/88) | 77% | Mejora Avanzada | 88 | 22 | 22 | 22 | `HND-Cis_dr_odilon_renderos_villa_adela VF 29 OCTUBRE 2026.pdf` |
| 7 | HND | CIS El Carrizal | `14.10780, -87.24220` | corrected | 77% (68/88) | 57% | Requiere Mejoras Prioritarias | 88 | 35 | 35 | 35 | `HND-Cis_carrizal con el plan de mejora.pdf` |
| 8 | MEX | B. Hospital General con Especialidades Juan María de Salvatierra | `24.11237, -110.31907` | pdf | 100% (95/95) | 82% | Mejora Avanzada | 95 | 28 | 24 | 24 | `MEX-WASH FIT - OPS Segunda entrega H. Salvatierra La Paz, BCS, México.pdf` |
| 9 | MEX | H.B.C. MANUEL VELASCO SUAREZ ACALA | `16.55668, -92.81486` | geocoded | 100% (92/92) | 58% | Requiere Mejoras Prioritarias | 0 | 0 | 0 | 0 | `MEX-CEDULA WASH-FIT 261026 ACTUALIZADO.pdf` |
| 10 | MEX | HGO-HNM.IMSS BIENESTAR. CD.OBREGON. SON. | `27.48388, -109.95506` | pdf | 92% (87/95) | 98% | Mejora Avanzada | 95 | 14 | 2 | 2 | `MEX-Hgo_hnm_imss_bienestar_cd_obregon_son (final).pdf` |
| 11 | MEX | HOSPITAL BASICO COMUNITARIO LAS VARAS IMSS BIENESTAR | `21.18888, -105.13464` | pdf | 85% (81/95) | 95% | Mejora Avanzada | 95 | 8 | 8 | 8 | `MEX-Hospital_basico_comunitario_varas_imss_bienestar.pdf` |
| 12 | MEX | HOSPITAL DE LA COMUNIDAD DE NAUTLA | `20.19727, -96.75859` | pdf | 86% (82/95) | 81% | Mejora Avanzada | 95 | 23 | 23 | 23 | `MEX-Hospital_comunidad_nautla.pdf` |
| 13 | MEX | Hospital de la Mujer | `21.48023, -104.84615` | pdf | 100% (95/95) | 88% | Mejora Avanzada | 95 | 21 | 21 | 21 | `MEX-Hospital_mujer 13nov2026.pdf` |
| 14 | MEX | HOSPITAL DE LA MUJER | `24.79597, -107.45034` | pdf | 99% (94/95) | 90% | Mejora Avanzada | 95 | 16 | 15 | 17 | `MEX-Hospital_mujer.pdf` |
| 15 | MEX | HOSPITAL DE LA NIÑEZ Y LA MUJER | `22.11656, -100.98634` | pdf | 79% (75/95) | 81% | Mejora Avanzada | 95 | 27 | 27 | 28 | `MEX-Hospital_ninez_y_mujer 291026.pdf` |
| 16 | MEX | HOSPITAL DR. MANUEL CAMPOS | `19.84467, -90.53219` | pdf | 100% (95/95) | 62% | En Proceso de Mejora | 95 | 52 | 52 | 52 | `MEX-Hospital_dr_manuel_campos.pdf` |
| 17 | MEX | HOSPITAL GENERAL "DR ENRIQUE CABRERA" | `19.36195, -99.22454` | pdf | 96% (91/95) | 79% | Mejora Avanzada | 95 | 29 | 28 | 30 | `MEX-WASH FIT · Reporte consolidado 13.11.2026.pdf` |
| 18 | MEX | HOSPITAL GENERAL DE CANCÚN "DR. JESÚS KUMATE RODRÍGUEZ" | `21.19544, -86.87653` | pdf | 89% (83/93) | 63% | En Proceso de Mejora | 93 | 61 | 42 | 47 | `MEX-Hospital_general_cancun_dr_jesus_kumate_rodriguez - 301026--.pdf` |
| 19 | MEX | Hospital General de Cd. Mante IMSS- Bienestar “Dr. Emilio Martínez Manautou” | `22.72681, -98.96958` | pdf | 100% (95/95) | 89% | Mejora Avanzada | 95 | 18 | 0 | 0 | `MEX - HOSPITAL GENERAL DE CD. MANTE.pdf` |
| 20 | MEX | HOSPITAL GENERAL DE MATAMOROS TAMAULIPAS "DR ALFREDO PUMAREJO LAFAURIE | `25.82624, -97.53287` | pdf | 100% (95/95) | 91% | Mejora Avanzada | 95 | 18 | 16 | 16 | `MEX-Hospital_general_matamoros_tamaulipas_dr_alfredo_pumarejo_lafaurie 29 oct 2026 FINAL.pdf` |
| 21 | MEX | Hospital General de Mexicali | `32.64458, -115.47561` | pdf | 87% (82/94) | 74% | En Proceso de Mejora | 94 | 82 | 30 | 30 | `MEX-Plan de mejora finalMEX-Hospital_general_mexicali.pdf` |
| 22 | MEX | Hospital General de San Pablo del Monte | `19.12645, -98.19992` | pdf | 88% (84/95) | 83% | Mejora Avanzada | 95 | 23 | 22 | 22 | `MEX-Hospital_general_san_pablo_monte.pdf` |
| 23 | MEX | Hospital General de Soledad de Graciano Sánchez | `22.16457, -100.93827` | pdf | 100% (95/95) | 79% | Mejora Avanzada | 95 | 29 | 24 | 29 | `MEX-Hospital_general_soledad_graciano_sanchez 30 octubre 2026.pdf` |
| 24 | MEX | HOSPITAL GENERAL DE TEKAX | `20.18674, -89.26454` | pdf | 95% (90/95) | 92% | Mejora Avanzada | 95 | 8 | 8 | 8 | `MEX-Hospital_general_tekax FINAL.pdf` |
| 25 | MEX | Hospital General de Temixco | `18.83677, -99.23888` | pdf | 88% (83/94) | 80% | Mejora Avanzada | 94 | 25 | 24 | 24 | `MEX-Hospital_general_temixco(final 281026).PDF` |
| 26 | MEX | HOSPITAL GENERAL DR EDUARDO VAZQUEZ N | `18.98624, -98.24171` | pdf | 100% (93/93) | 88% | Mejora Avanzada | 93 | 92 | 23 | 23 | `MEX-Hospital_general_dr_eduardo_vazquez_n-2_261113_214146.pdf` |
| 27 | MEX | HOSPITAL GENERAL DR RAYMUNDO ABARCA ALARCON | `17.60594, -99.52143` | pdf | 98% (94/96) | 75% | En Proceso de Mejora | 96 | 37 | 37 | 37 | `MEX-Hospital_general_dr_raymundo_abarca_alarcon- FINAL.pdf` |
| 28 | MEX | HOSPITAL GENERAL DR. NICOLAS SAN JUAN | `19.35034, -99.92065` | pdf | 100% (95/95) | 69% | En Proceso de Mejora | 95 | 48 | 58 | 48 | `MEX-Hospital_general_dr_nicolas_san_juan OK FINAL.pdf` |
| 29 | MEX | HOSPITAL GENERAL DR. NORBERTO TREVIÑO ZAPATA | `23.74821, -99.13745` | pdf | 80% (75/94) | 73% | En Proceso de Mejora | 94 | 31 | 30 | 30 | `MEX-Hospital_general_dr_norberto_trevino_zapata.pdf` |
| 30 | MEX | Hospital General Pachuca | `20.11401, -98.72263` | pdf | 100% (94/94) | 91% | Mejora Avanzada | 94 | 1 | 0 | 0 | `MEX-Hospital General de Pachuca  WASH FIT - OPS.pdf` |
| 31 | MEX | Hospital General Playas de Rosarito | `32.36275, -117.05525` | pdf | 89% (85/95) | 91% | Mejora Avanzada | 95 | 18 | 14 | 14 | `MEX-Hospital_general_playas_rosarito correccion 13nov2026.pdf` |
| 32 | MEX | Hospital Imss Bienestar Copala | `16.60831, -98.98991` | pdf | 100% (92/92) | 80% | Mejora Avanzada | 92 | 28 | 28 | 28 | `MEX-Hospital_imss_bienestar_copala.pdf` |
| 33 | MEX | Hospital Materno Infantil Magdalena Contreras | `19.31958, -99.23893` | geocoded | 88% (84/95) | 78% | Mejora Avanzada | 95 | 28 | 27 | 27 | `MEX-Hospital_materno_infantil_magdalena_contreras.pdf` |
| 34 | MEX | HOSPITAL MATERNO-NEONATAL DR. RAFAEL PASCACIO GAMBOA | `16.74573, -93.11690` | pdf | 89% (85/95) | 92% | Mejora Avanzada | 95 | 9 | 8 | 8 | `MEX-Hospital_materno_neonatal_dr_rafael_pascacio_gamboa.pdf` |
| 35 | MEX | Hospital Regional de Alta Especialidad de la Península de Yucatán | `21.01998, -89.58194` | pdf | 87% (83/95) | 86% | Mejora Avanzada | 95 | 25 | 18 | 18 | `MEX-YUC-HRAEPY-Reporte-29OCT.pdf` |
| 36 | MEX | Hospital Regional de Alta Especialidad Dr. Juan Graham Casasus | `17.97784, -92.98590` | pdf | 85% (81/95) | 83% | Mejora Avanzada | 95 | 19 | 19 | 19 | `MEX-Hospital_regional_alta_especialidad_dr_juan_graham_casasus.pdf` |
| 37 | MEX | UMAE Pediatria | `19.40700, -99.15179` | pdf | 85% (81/95) | 87% | Mejora Avanzada | 95 | 14 | 2 | 43 | `MEX-Umae_pediatria 13.11.2026.pdf` |
| 38 | PER | HOSPITAL MARIA AUXILIADORA | `-12.16095, -76.95828` | pdf | 92% (87/95) | 93% | Mejora Avanzada | 95 | 14 | 16 | 13 | `PER-Hospital_maria_auxiliadora.pdf` |
| 39 | SLV | UNIDAD DE SALUD ESPECIALIZADA SAN MIGUELITO | `13.71105, -89.18141` | pdf | 83% (71/86) | 92% | Mejora Avanzada | 86 | 8 | 7 | 7 | `SLV-Unidad_salud_especializada_san_miguelito 13.11.2026.pdf` |
