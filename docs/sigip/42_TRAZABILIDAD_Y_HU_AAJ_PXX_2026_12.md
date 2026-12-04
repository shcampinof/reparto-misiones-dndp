# SIGIP-DP | Trazabilidad y backlog para la transición a AAJ-PXX

Corte del 3 de diciembre de 2026. Este backlog desarrolla la [propuesta de lógica de negocio](41_LOGICA_NEGOCIO_AAJ_PXX_2026_12.md). Los criterios describen el comportamiento objetivo. Su activación institucional depende del procedimiento controlado y de las decisiones que se indican por frente. Las HU de julio conservan sus identificadores para rastrear requisitos y pruebas.

## 1. Brechas verificadas en el aplicativo

| Capacidad | Base aprovechable | Brecha que debe resolver el cambio |
| --- | --- | --- |
| Radicación y seguimiento | Formularios por área, borradores, detalle, bandejas, portafolio e ítems independientes. | Entrada y bandeja común con clasificación por línea, materia, programa, etapa y servicio. Investigación puede asignar al crear, mientras Víctimas espera aval. Incorporar verificación regional y confirmación antes de la asignación en el régimen nuevo. |
| Faltantes | Reporte de problemas en Investigación y devolución previa de la solicitud en Víctimas. | Crear requerimiento documental posterior al reparto, respuesta del titular, plazo propio, control de suficiencia y manejo del vencimiento. |
| Calidad | Investigación devuelve con observación libre, vuelve a ejecución y conserva versiones. El visto bueno exige constancia de verificación y el envío tiene una acción propia. | Causal catalogada, estado y plazo de ajuste, nueva revisión por versión y evidencia de remisión y archivo. Definir revisión pericial bajo AAJ-PXX con la reserva aplicable. |
| Víctimas | F171, improcedencia motivada, históricos y continuaciones vinculadas. | Mapear los formatos y controles al régimen nuevo. Proteger el acceso legado y decidir el tratamiento del producto, de la constancia de imposibilidad, de anexos y de la actualización financiera. |
| Numeración | Clave `INV-AAAA-NNNNN`, visualización `AAAA-NNNNN`, claves legadas e identificador judicial separado. | Serie institucional, origen del número en la radicación, contrato con SGDEA y alias compatibles. El prefijo «MT» requiere decisión de grafía y alcance. |
| Reparto y permisos | Estrategias, cobertura, novedades, explicación, operación transaccional y permisos por capacidad y alcance. | Exclusividad de línea y conflicto, validación y confirmación regional, delegación, conciliación con SGDEA y decisión sin candidato. Revisar proyecciones por línea y no ampliar privilegios al compartir interfaz. |
| Archivo y seguimiento | Referencias, PDF versionados, historial, bandeja de avisos, exportación básica y registro de envío en Investigación. | Integración o evidencia verificable del envío oficial y archivo SGDEA. Control regional diario, consolidación nacional, audiencia y reportes por línea con datos mínimos. Un aviso de bandeja tiene estado distinto al de una comunicación confirmada. |

El contraste usa el código local y la documentación del entorno de pruebas. [Portal](../../frontend/src/pages/PortalPage.jsx) · [Operaciones de Investigación y Víctimas](../../backend/src/modules/demo/service.js) · [Remisión y envío](../../backend/src/modules/investigacion/adjustments.js) · [Incremento persistente](30_INCREMENTO_FUNCIONAL_PERSISTENTE_2026_10_16.md) · [Preparación del adaptador Oracle](36_ENTORNO_LINUX_Y_ADAPTADOR_ORACLE.md).

### Reglas anteriores afectadas

| Reglas de la línea base | Propuesta de transición y ámbito |
| --- | --- |
| RN-ALC-001/002/005/006 y RN-COM-002/020 | Núcleo común con clasificación por línea, materia, programa y servicio, autorización por alcance y ciclo compartido para AAJ-PXX. Conservar la política aplicada al registro legado. |
| RN-COM-011/012/015/016 y RN-INV-001–009 | Recepción, verificación y radicación diferenciadas. Una identidad interna estable y número institucional separado del radicado del caso, del identificador técnico y del expediente. Requisitos por tipo de servicio. |
| RN-VIC-001/002/020–023, RN-INV-028/029 y RN-COM-021–025 | Verificación inicial común y requerimiento posterior del ejecutor. Cambiar los actos de devolución con sus propios actores, estado, plazo y evidencia. |
| RN-COM-040–045, RN-INV-011–015 y RN-VIC-040–042 | Plazos por hito, versión, servicio y calendario. El borrador actualiza campo, utilidad pública y pericia y establece relojes de subsanación y ajuste. Ratificar vigencia y cómputo. |
| RN-COM-050–058, RN-INV-020–027 y RN-VIC-030–039 | Reparto común con filtros por línea/equipo, cobertura, competencia y conflicto, decisión regional y excepciones motivadas. Conservar políticas de elegibilidad específicas autorizadas. |
| RN-INV-031/032 y RN-VIC-050–052, RN-COM-009/060–066 | Verificación previa del producto AAJ-PXX, corrección y nueva revisión, remisión y archivo SGDEA. Mantener reserva de documentos legados y validar los permisos de revisión nuevos. |
| RN-INV-033–039 y RN-VIC-043–049 | Continuidad, ampliación, reasignación y sustitución de titular con acciones diferenciadas. Aplicar autorización y vínculo a la misión origen. |

## 2. Observaciones anteriores y documentos complementarios

### 2.1 Observaciones funcionales del equipo de Investigación

El escrito de la carpeta `Observaciones` se identifica como procedente de la Regional Antioquia del Grupo de Investigación para la Defensa. El documento de Ajustes v2 recoge el recorrido de la demo de octubre. Las precisiones específicas de peritos se contrastaron con los documentos de la carpeta `Victimas` y con la transcripción del 8 de octubre. La fuente de cinco y tres días hábiles para el nuevo régimen es el borrador de diciembre. [Observaciones para revisión funcional](<../../Documentos Fuente/Observaciones/Observaciones para revisión funcional del aplicativo.docx>) · [Trazabilidad del recorrido y de los ocho ajustes](27_AJUSTES_INVESTIGACION_2026_10_16.md) · [Retroalimentación escrita de Víctimas](<../../Documentos Fuente/Victimas/DEFENSORIA DEL PUEBLO.docx>).

| N.º | Materia | Tratamiento en la transición |
| --- | --- | --- |
| 1 | SPOA | Conservar validación textual de 21 dígitos únicamente donde corresponda por materia penal. Mantener el radicado por materia y ceros iniciales. |
| 2 | Términos y audiencia | Conservar advertencia preventiva. Separar audiencia, término de servicio y orden judicial notificada. Bloqueos por anticipación requieren regla aprobada. |
| 3 | Extensión del texto | Conservar validación técnica y contador donde exista. Definir umbral funcional para hechos, hipótesis y actividades. Usar apoyos para describir labores concretas por ítem. |
| 4 | Portafolio | Mostrar alcance, insumos, exclusiones, formatos y cobertura del servicio antes de agregarlo. Conservar catálogo versionado. |
| 5 | Número y trazabilidad | Conservar la misma identidad al corregir. Registrar año y cinco dígitos, expediente, alias y número de cada comunicación por separado. |
| 6 | Ampliación solicitada por defensor | Vínculo al encargo y caso inicial, labores adicionales y, si se autoriza, hipótesis revisada. Definir punto de corte, responsable, continuidad y término. |
| 7 | Adjuntos | Versionar anexos, ofrecer carga o referencia autorizada según tipo documental y resolver límites, antimalware, fallas de acceso, retención y repositorio. |
| 8 | Campos editables por PAG | Propuesta D de separar clasificación administrativa de objeto, hipótesis y datos aportados por el OSNDP. Aplicar una matriz de campos, estados, actor y evidencia antes de habilitar edición. |
| 9 | Especialidad o apoyo regional adicional | Conservar derivadas con actividades pendientes y realizadas, destino y recepción trazable. La regional receptora asigna dentro de su alcance. |
| 10 | Reparto asistido | Mostrar al PAG la recomendación, criterios, carga vigente y exclusiones. Confirmación humana propuesta. Cualquier designación distinta requiere competencia, causal y soporte. |
| 11 | Devolución inicial | Registrar faltantes formales, motivo y notificación. Confirmar en AAJ-PXX la habilitación, responsable y transición de retorno. Es una acción anterior al reparto y distinta de solicitar subsanación en ejecución o devolver por calidad. |
| 12 | Consulta y estadísticas | Recuperar responsables, fechas, situación, carga, vencimientos y cortes por ámbito. Mantener exportación autorizada. Contrastar todos los campos antes de sustituir F147/F164. |

La remisión regional directa y el envío después del visto bueno tienen antecedentes utilizables en el diseño. El reporteo Excel, el portafolio, la numeración de cinco dígitos y las constancias ya tienen base en el repositorio. Quedan por ajustar la autoridad de prórroga, el checklist oficial, la respuesta a faltantes, la numeración con prefijo, la finalización en SGDEA y el cotejo de notificaciones efectivas. [Ajustes de octubre](27_AJUSTES_INVESTIGACION_2026_10_16.md) · [Contraste de las reuniones](28_REVISION_REUNIONES_OCTUBRE_Y_CIERRE_DE_INQUIETUDES.md).

### 2.2 Respuestas #112 y matrices de reparto GID

| Evidencia | Qué incorporar | Qué ratificar o conservar como antecedente |
| --- | --- | --- |
| Respuesta #112, novedades administrativas | Tipo, inicio, fin, número y fecha del acto o certificación. Referencia al lugar autorizado de custodia. Evitar capturar contenido de incapacidades en SIGIP. | Responsable de registro, fuente oficial y efecto de la ventana anticipada y los trabajos activos conforme a §1.4.26. |
| Respuesta #112, cambio de investigador | Antecedente de PAG delegado, memorando SGDEA con número y fecha, motivo y trazabilidad del antes y el después. | Ratificar delegación regional para reasignar, condiciones de designación directa y salvaguardas de equipos por línea. |
| Respuesta #112, nuevas labores y sustitución | Mantener datos del proceso en la ampliación, versionar labores y eventual hipótesis. Registrar sustitución de defensor con evidencia y aviso, sin activar otro reparto. | Matriz de edición y punto de corte. La nueva labor no cambia por sí sola al ejecutor ni amplía el término de un encargo anterior. |
| Matriz de especialidades, hojas `Regional`, `Especialidad`, `Investigadores` | Fuente inicial de capacidades territoriales y portafolio, con servicios, insumos y actividades no disponibles. Cargar por lote versionado y aprobado, con control de duplicados y fuente. | Contrastar cobertura, disponibilidad, competencias y catálogos con la planta e identidad institucional actualizadas. El directorio con datos personales queda bajo acceso restringido. |
| Tabla de delitos, hojas por categoría y competencia | Semilla del catálogo penal, con artículo, descripción y competencia. Resolver duplicidades y discrepancias entre hojas al homologar. | Validar fuente, vigencia y relación efectiva con grados y servicios. La competencia no determina por sí sola un grado exacto o mínimo. |

[Respuestas y matrices de la carpeta RV](<../../Documentos Fuente/RV__SUGERENCIAS_PARA_PRÓXIMA_REUNIÓN_CON_GRUPO_DE_TRANSFORMACIÓN_DIGITAL_-_PROYECTO_REPARTO_GID>) · [Reglas anteriores de reparto](02_REGLAS_DE_NEGOCIO_SIGIP_DP.md#43-política-de-reparto-de-investigación).

### 2.3 Inventario de aportes y límites de la evidencia

| Grupo documental | Tratamiento |
| --- | --- |
| SD-P03 v10, F04, levantamiento y socialización de utilidad pública | El SD-P03 aporta verificación y devolución inicial, solicitud de documentos o permisos, prórroga, F82, F147 y entrega por SGDEA. El F04 y el levantamiento sirven para mapear identidad, hechos, hipótesis y labores. La socialización de utilidad pública describe el antecedente de 15 días calendario por memorando, frente a 25 hábiles en AAJ-PXX. Solicitar alcance de sustitución antes de cambiar términos o formatos. |
| SD-P06, I14, F163/F164/F168/F169/F170/F171, respuestas y `Libro1.xlsx` | Conservar hechos y varias personas con vínculos, datos de audiencia y habilitación por ley/programa y disciplina. Mapear requisitos psicología/finanzas, entrega, improcedencia, ampliaciones y actualización de cifras. F168/F169 se conservan en el ámbito indicado por el área, con sus formularios y fórmulas oficiales. Mantener registro de jornadas/acopios y F170 fuera del reparto ordinario. Cotejar cobertura Atlántico/Caribe y la operación de sede central frente a nueva regionalización. |
| Comunicación de Víctimas y Comité de Gobernanza | Sirven para delimitar interoperabilidad y contextualizar el trámite, incluidos casos con varias personas y datos de representación. La representación judicial general en IRIS permanece a cargo de ese proceso. Usar una referencia externa de caso donde corresponda. |
| BPMN, plan, acta de inicio, propuesta de arquitectura/GLPI, diccionario, diagrama y prototipos | Referencias de alcance, datos y decisiones de diseño. Mantener normalización, trazabilidad, métricas y facultades por rol donde sean consistentes. Evitar adoptar estimaciones de plazos, ponderaciones, topes, cargos o plataformas de los prototipos como reglas institucionales. |
| Transcripciones y resúmenes de reuniones | Se contrastaron transcripciones de octubre y análisis previos. Los resúmenes automáticos sirven para ubicar temas. Las grabaciones y los ZIP se inventariaron, sin reescucha integral. Los ZIP de fuentes no añadieron nombres de documentos distintos de los ya extraídos. La propuesta Civil/Penal/Víctimas se basa en el relato aportado, sin acta nueva en la carpeta revisada. |
| Insumos faltantes | Solicitar la versión controlada de AAJ-PXX y las plantillas de verificación y Control de Misiones. El borrador de diciembre contiene control de cambios y un flujograma de plantilla. Se tomó el contenido vigente de la edición del borrador, dejando fuera las supresiones marcadas. El F82 y el F147 están referenciados en la copia de SD-P03. Falta contar con las plantillas controladas para acreditar el catálogo oficial y el mapeo completo de campos. |

Fuentes de contraste: [SD-P03](<../../Documentos Fuente/Reparto misiones de trabajo investigadores/Levantamiento de información/3. SD-P03 (6).pdf>) · [Socialización de utilidad pública](<../../Documentos Fuente/Reparto misiones de trabajo investigadores/Levantamiento de información/5. Socialización medidas de MT de utilidad pública.pdf>) · [Procedimiento y formatos previos de Víctimas](23_VALIDACION_DOCUMENTAL_VICTIMAS_2026_10_08.md) · [Reparto pericial de julio](22_ANALISIS_VIDEO_REPARTO_PERITOS_2026_10_08.md) · [Reuniones de octubre](28_REVISION_REUNIONES_OCTUBRE_Y_CIERRE_DE_INQUIETUDES.md).

## 3. Ajustes a las 32 historias originales

**Mantener** conserva la intención y el criterio que ya corresponde al proceso. **Ajustar** actualiza alcances, catálogos o criterios. **Replantear** cambia la responsabilidad, acción o momento del flujo. Una referencia entre historias preserva el requisito y evita implementar dos veces el mismo recorrido. La [matriz original](06_MATRIZ_TRAZABILIDAD_32_HU.md) conserva el contexto de julio y octubre y el antecedente de cada HU.

| HU | Tratamiento | Historia objetivo y criterio de aceptación principal |
| --- | --- | --- |
| HU-01 | Mantener | Iniciar sesión con identidad institucional. Dado un usuario válido, se cargan capacidades vigentes y alcance por rol, línea, regional y encargo. |
| HU-02 | Mantener | Recuperar el acceso por el proveedor de identidad y canal institucional. SIGIP dirige a ese canal. |
| HU-03 | Mantener | Expirar sesión inactiva según política. Advertir y bloquear operaciones con sesión vencida, conservando borradores permitidos. |
| HU-04 | Replantear | Consultar una bandeja y radicar desde una entrada común. Los filtros y cambios de contexto respetan los alcances autorizados. El registro exige una combinación habilitada de clasificación. |
| HU-05 | Ajustar | Administrar capacidades, delegaciones, suplencias y vigencia. Una cuenta técnica carece de facultad operativa y acceso reservado por defecto. |
| HU-06 | Ajustar | Gestionar habilitación de ejecutor por línea/equipo, especialidad, cobertura y programa. Una habilitación vencida o incompatible queda excluida. |
| HU-07 | Ajustar | Gestionar portafolio de investigación, técnico-científico y laboratorio. Publicar por versión, vigencia, actividades, guías y requisitos, con consulta desde el formulario. |
| HU-08 | Ajustar | Gestionar servicios periciales, incluidos psicología y financiera, con guía por línea/materia. Mantener históricos del servicio retirado y evitar duplicación de evaluación y dictamen cuando constituyen una sola labor. |
| HU-09 | Ajustar | Gestionar delitos y competencia para el ámbito penal autorizado. Un cambio de catálogo conserva la clasificación histórica. Criterios de grado se aplican si existe una política aprobada. |
| HU-10 | Mantener | Gestionar regionales y territorios por catálogo institucional. La elegibilidad usa cobertura del servicio y destino efectivo, no una cantidad fija de regionales. |
| HU-11 | Replantear | Crear una misión desde un formulario común. Guardar borrador y presentar una sola vez con caso, clasificación e ítems compatibles. La recepción abre verificación regional. |
| HU-12 | Ajustar | Consultar mis misiones, incluidos ítems, estado, plazos, requerimientos y remisión/archivo. El titular ve solo su alcance. |
| HU-13 | Ajustar | Solicitar nuevas labores vinculadas. Exigir motivo, conservar el caso, registrar cambios de labores y posible hipótesis autorizada, y aplicar política de continuidad. |
| HU-14 | Replantear | Capturar requisitos periciales como variante de HU-11. Para Víctimas, vincular personas, parentesco, hecho, soportes y programa sin duplicar el caso. |
| HU-15 | Ajustar | Consultar peritajes en HU-12 con filtros de línea, programa y servicio, constancias y versiones autorizadas. |
| HU-16 | Ajustar | Solicitar continuación pericial vinculada. Conservar el producto histórico, proponer mismo perito elegible y enviar a excepción autorizada si no procede. Punto de corte y plazo por ratificar. |
| HU-17 | Replantear | Verificar ingresos en bandeja regional. PAG o designado registra controles sobre clasificación y condiciones del reparto antes de confirmarlo. |
| HU-18 | Ajustar | Devolver inicialmente al titular si el contrato lo habilita. Exigir motivo, observación y evidencia. El reenvío crea otra versión y mantiene identidad de misión. |
| HU-19 | Ajustar | Consultar historial de correcciones iniciales, requerimientos y ajustes de calidad con filtros por hito y motivo, limitado por alcance. |
| HU-20 | Ajustar | Registrar novedades con vigencia, tipo, efecto y soporte referenciado. La exclusión anticipada de nuevos encargos se evalúa separada de la continuidad de los activos. |
| HU-21 | Ajustar | Gestionar reasignación técnica y sustitución de titular con operaciones separadas, motivo, referencia SGDEA y auditoría. Sustituir titular conserva asignación. |
| HU-22 | Replantear | Confirmar reparto regional de ítems con recomendación calculada en servidor. Auditar candidatos, exclusiones y desempate, y comprobar elegibilidad al confirmar. |
| HU-23 | Replantear | Aplicar el motor de HU-22 con elegibilidad pericial por disciplina, equipo, territorio y programa. Mantener reglas legadas por vigencia y evitar umbral o grado fijo extrapolado. |
| HU-24 | Replantear | Usar verificación regional común de HU-17 bajo AAJ-PXX. Asociar el aval P06 previo al reparto con su régimen histórico y con la versión sometida del ítem. |
| HU-25 | Replantear | Verificar la calidad de la versión sometida. Visto bueno habilita remisión. Devolución motivada abre el plazo de ajuste. El contenido se habilita solo conforme a la regla de reserva. |
| HU-26 | Replantear | Registrar designación directa o decisión de falta de candidato con autoridad, regla aplicada, causal y soporte. El rol central de seguimiento requiere delegación expresa para intervenir operativamente. |
| HU-27 | Ajustar | Consultar mis encargos por línea, estado, plazo y prioridad. Identificar el siguiente responsable y separar informes en ajuste de la ejecución ordinaria. |
| HU-28 | Ajustar | Registrar análisis, actuaciones y evidencia por actividad. Solo ejecutor asignado actúa, con constancia de restricciones, comisión, comité o cadena de custodia cuando aplique. |
| HU-29 | Replantear | Someter informe completo, parcial o con constancia de imposibilidad. Conservar versión y pasar a calidad bajo AAJ-PXX. Registrar remisión y archivo como eventos diferenciados. |
| HU-30 | Ajustar | Calcular relojes independientes y semáforos desde el evento de cada regla. Las fechas sobreviven cambios de vigencia y muestran el calendario utilizado. |
| HU-31 | Ajustar | Consultar control regional diario y consolidado nacional por permisos, línea, materia, servicio, territorio y fecha de corte. Diferenciar solicitudes, ítems, productos y personas. |
| HU-32 | Ajustar | Exportar control de cargas, plazos y resultados con filtros, fórmulas, alcance y auditoría. El fichero respeta los permisos y permite cotejo con el formato oficial. |

## 4. Historias complementarias para el nuevo ciclo

| HU propuesta | Como persona responsable, necesito | Criterios de aceptación y fuente |
| --- | --- | --- |
| HU-33 Subsanar información después de asignar | Como ejecutor, solicitar aclaraciones o documentos al OSNDP. | Para ítem asignado y ámbito autorizado, el requerimiento enumera faltantes, comunica al titular y abre un reloj de cinco hábiles conforme a política. Quedan accesibles versiones, respuesta y estado. Dado el vencimiento sin subsanación, el ejecutor registra viabilidad total/parcial o informe con constancia. Actos 4–5 y 10. |
| HU-34 Ajustar informe devuelto | Como ejecutor, corregir y reenviar la versión devuelta para nueva revisión. | Con observación, causal oficial activa y constancia, la devolución registra tres días hábiles y deja el informe anterior consultable. La nueva versión vuelve a verificación y carece de visto bueno heredado. Actos 11–12. |
| HU-35 Identificar misión y expediente | Como PAG u OSNDP, distinguir y buscar número de misión, expediente y radicado judicial. | Radicación registra un número válido y único en su serie, conserva alias e idempotencia y no genera otro número al corregir. Un complemento usa una referencia independiente según SGDEA. §1.4.19, §1.4.24 y act. 3. |
| HU-36 Registrar remisión y archivo | Como ejecutor, remitir el informe verificado y conformar el expediente. | Guardar evidencia de remisión, versión y destinatario, y una comprobación distinta para archivo. Una falla externa permanece conciliable y puede reintentarse sin duplicar comunicaciones. Actos 13–14. |
| HU-37 Gestionar audiencia y comisión | Como ejecutor o responsable regional, registrar citación y vincular autorización y comparecencia. | La audiencia referenciada conserva vínculo al informe, permite el trámite de desplazamiento y registra el resultado y soporte de comparecencia en el expediente. Actos 7–8 y 15–16. |
| HU-38 Prorrogar un término | Como ejecutor, argumentar una prórroga antes del vencimiento. | Solicitud motivada, OSNDP destinatario, PAG informado, registro de decisión y conservación del término inicial. El reloj cambia tras constancia autorizada, con tope y vigencia de política. Act. 9. |
| HU-39 Aislar acceso entre líneas | Como responsable regional, garantizar equipos independientes y reserva por encargo. | Un caso con defensa y víctimas permite solicitudes separadas. Candidato en encargo simultáneo incompatible se excluye con motivo. APIs, descargas, búsquedas y reportes evitan acceso cruzado aun con el mismo SPOA. §§1.4.3–1.4.6. |
| HU-40 Resolver falta de capacidad | Como PAG regional, decidir y comunicar una alternativa cuando no haya candidato. | Persistir motivo verificable, responsable y término. La decisión autorizada documenta remisión, designación procedente o imposibilidad informada al OSNDP. §1.4.30. |
| HU-41 Conservar el régimen de cada encargo | Como responsable funcional, aplicar una nueva versión a partir del corte aprobado manteniendo acceso, documentos y plazos legados. | Dado un expediente anterior, se conservan identificadores, vencimientos, titularidad, reserva y eventos. Cada cambio excepcional requiere acto y evidencia auditables. Propuesta D de transición. |

## 5. Decisiones para la validación funcional

| Decisión P | Área responsable sugerida | Resolución verificable |
| --- | --- | --- |
| DEC-AAJ-VIGENCIA | DNDP y Planeación | Versión controlada, fecha efectiva, sustitución de SD-P03/SD-P06-I14 y tratamiento de casos en curso, formatos históricos y utilidad pública. |
| DEC-AAJ-LINEAS | DNDP y regionales | Catálogo de cuatro líneas, materias y programas, diseño de Civil/Penal/Víctimas, cobertura de asuntos públicos y reglas de exclusividad por caso, persona y periodo. |
| DEC-AAJ-REGIONAL | DNDP y Defensorías Regionales | RACI por acto y rol, confirmación de reparto, devolución inicial, edición, remisión, suplencia, designación, reasignación, traslado de titular y autoridad de comisión. |
| DEC-AAJ-PLAZOS | Dueño del procedimiento y regionales | Recepción o radicación para reparto, cómputo institucional, tabla por servicio, orden judicial, alcance de suspensiones por novedad, alertas y autoridad de prórroga. |
| DEC-AAJ-SUBSANACION | Dueño del procedimiento | Hito oficial de comunicación, efecto sobre plazo de ejecución, respuesta parcial o tardía, escalamiento y repetición de requerimientos. |
| DEC-AAJ-CALIDAD | DNDP, Planeación y responsables de Víctimas | Checklist y causales oficiales, número de selecciones, flujo de reversiones y mora de ajuste. Autorizar modalidad y alcance del control de calidad y el acceso al producto pericial sujeto a reserva. |
| DEC-AAJ-NUMERO | Gestión Documental y TIC | Formato, prefijo, emisor y ámbito de secuencia, momento de asignación, identificador SGDEA y alias históricos. |
| DEC-AAJ-SGDEA | Gestión Documental y TIC | Sistema maestro, roles, contrato técnico o canal transitorio, evidencias admitidas, firma, formatos vigentes, antigüedad/retención y control de cierre y audiencia posterior. |
| DEC-AAJ-PERICIAL | DNDP y responsables periciales | Homologar F163/F164/F171 y controles AAJ-PXX. Aclarar improcedencia, continuidad, ampliación y actualización de cifras, agrupación de víctimas y límite operativo de carga masiva. |

## 6. Secuencia para implementar y comprobar

1. **Contrato de transición.** Cerrar vigencia, catálogos, RACI y acceso reservado. Versionar políticas por régimen, activar mediante configuración con evidencia y preparar migración aditiva. Clasificar legados mediante correspondencias explícitas. Dejar revisión humana para equivalencias ambiguas. Ensayar compatibilidad con las rutas existentes, respaldo y reversión de la activación.
2. **Ingreso, bandejas y reparto.** Implementar clasificación común y verificación regional con políticas por ítem. Reutilizar catálogos, casos, borradores, documentos y motor. Asegurar concurrencia e idempotencia en radicación, asignación y remisión. Modelar la proyección regional y nacional desde permisos de servidor.
3. **Ejecución, subsanación y calidad.** Agregar requerimientos, versiones, relojes, catálogo de causales y control de calidad. Habilitar los servicios de cada línea cuando estén resueltos permisos y evidencias. Reutilizar el calendario, versionado documental, outbox y transacciones.
4. **Entrega, archivo y seguimiento.** Integrar el contrato SGDEA o activar el registro institucional de constancias autorizado, con reintento, reconciliación, auditoría y permisos. Mapear el Control de Misiones y de Audiencias. Validar totalización y exportaciones con ejemplos de operación regional.

Ampliar el monolito modular con operaciones explícitas en núcleo, reparto e integraciones, conservando las políticas y el historial de los servicios existentes. La migración deberá cubrir las rutas y el repositorio efectivamente usados por el piloto, incluidas sus restricciones de integridad. Evitar que una copia histórica reabra solicitudes finalizadas o cambie el expediente maestro. Cada incremento entrega esquema, contratos API, estados, interfaz, pruebas y registro de versiones y decisiones.

### Pruebas de aceptación que deben acompañar el cambio

| Escenario | Comprobación esperada |
| --- | --- |
| Civil, Penal, Víctimas y asuntos públicos | Validar combinaciones habilitadas y rechazar una combinación inválida. SPOA con ceros iniciales, captura como texto y validación solo donde rige. Dos líneas sobre el mismo proceso conservan permisos y equipos independientes. |
| Recepción, verificación, reparto y cola | El servidor impide confirmar antes de verificar, distingue recepción y radicación y conserva explicación. Probar permisos, ausencia de candidato, novedad vigente, empate determinista y dos confirmaciones concurrentes que compiten por el mismo candidato. |
| Ítems múltiples, remisión y sustitución | Dos especialidades tienen ejecutor y término independientes. Una remisión regional conserva el original y sus tareas realizadas. Sustituir al OSNDP no dispara reparto. La corrección de un ítem preserva los demás. |
| Subsanación de solicitud | Reproducir respuesta a tiempo, incompleta y ausencia de respuesta con los tres resultados de viabilidad. Probar vencimiento, respuesta tardía según política, falta de permiso, reenvío idempotente y conservación de anexos. |
| Calidad, devolución y reserva | Aceptar causal vigente, rechazar causal inactiva y decisión sobre versión obsoleta. Verificar tres días hábiles, reenvío, evidencia de visto bueno y fallos de acceso cruzado por módulo, búsqueda o enlace directo. El F171 legado conserva su política. |
| Calendario, orden judicial y prórroga | Fin de semana, festivo, cambio de vigencia y de año, horas de corte, orden judicial prioritaria y prórroga solicitada antes y después del plazo. Una prórroga pendiente o devolución no cambia el término original. |
| Numeración y archivos | Verificar secuencia concurrente por serie, conservación de alias y número al corregir, reintento con el mismo identificador de envío o archivo, rechazo ante hash/versión distinta y registro de notificación fallida. Probar carga autorizada y acceso denegado. |
| SGDEA, entrega y audiencia | Pruebas de contrato por radicación, remisión y archivo, incluidos tiempo de espera, respuesta repetida y fallo parcial. La revisión interna no prueba remisión. Probar cierre con y sin audiencia, expediente parcial y soporte de comparecencia. |
| Regresión anterior | Ejecutar escenarios del [backlog base](05_BACKLOG_MVP_PROPUESTO.md#5-casos-de-aceptación-de-extremo-a-extremo) donde aplique el régimen legado, incluidos aprobación previa, improcedencia, F171 y continuidad. Mantener como alcance condicionado masiva y demás criterios pendientes del backlog, con su escenario cuando se habiliten. |

El registro general de decisiones referencia este conjunto en [docs/decisions](../decisions/README.md#transición-propuesta-para-aaj-pxx-diciembre-de-2026).

## 7. Evidencia del despliegue de pruebas del 3-dic-2026

- HU-33 a HU-36. Subsanación documental posterior al reparto, revisión por versión, numeración y registro de constancias probados con Oracle. Una misión penal y un peritaje civil de Víctimas compartieron serie de numeración y entrada.
- HU-37 y HU-38. La política provisional v2 registra comisión, su verificación, prórroga y decisión, citación y comparecencia con constancias. La entrega termina una petición pendiente de prórroga sin alterar el vencimiento.
- HU-40. Se puede registrar la respuesta al OSNDP por falta de capacidad y cerrar el ítem con constancia. La autoridad para el recálculo, remisión o designación sigue en DEC-AAJ-REGIONAL.
- HU-41. El flujo se activa por política y conserva la versión de cada misión. La aplicación de nuevos parámetros a expedientes anteriores requiere decisión expresa.

La [bitácora de consolidación](41_CONSOLIDACION_MVP.md#v04--aaj-pxx-en-linux-de-pruebas) contiene las misiones de prueba, la versión del servicio y las verificaciones pendientes.

## Ratificación funcional y alcance del primer corte

| Reglas e historias | Fuente | Estado de implementación del corte |
| --- | --- | --- |
| RN-COM-050–058, HU-22–24, HU-39 | Respuestas de Investigación 1 y §§1.4.2–1.4.4, 1.4.15 y 1.4.26 | Prioridad inmediata con soporte y fecha de recepción. Exclusión anticipada 25/45 hábiles desde el registro de novedades. Mantener criterios usados por el motor y el historial de decisiones. |
| RN-COM-040–044, HU-33/34/38 | §§1.4.16–1.4.17 y actos 5, 9 y 12 | Campo/utilidad pública 25, peritajes 45 hábiles, desde asignación; prevalencia del plazo judicial inferior. Subsanación y ajuste conservan términos propios. El cambio de roles de prórroga queda para el siguiente corte. |
| RN-VIC-031/038 | Validez de referencia Atlántico; decisión territorial pendiente | Admisión de nuevas misiones AAJ-PXX en Atlántico. La selección depende de la cobertura, disciplina y ley vigentes del candidato. |
| HU-36 y HU-40 | Actos 13–14 y §§1.4.30, 1.4.32, 1.4.34–1.4.35 | Remisión y archivo por ejecutor, registro diario regional y consolidación central. En el flujo se identifica escalamiento y facultad de designar pendiente. |
| HU-41 | Transición versionada | El cambio aplica a misiones que capturen la política activa. Los términos y el régimen de expedientes anteriores se conservan. |

Pruebas de aceptación esperadas en Linux con Oracle. Verificar término ordinario, utilidad pública, protección de derechos humanos, orden judicial más corta, ventanas y límites de novedad, territorio inválido, Atlántico sin candidato, alcance regional del PAG y preservación de las misiones anteriores.
