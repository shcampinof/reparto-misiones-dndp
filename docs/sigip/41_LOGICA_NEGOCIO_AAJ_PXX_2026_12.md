# SIGIP-DP | Lógica de negocio propuesta para AAJ-PXX

**Corte del análisis:** 3 de diciembre de 2026. **Estado:** propuesta para validación funcional con base en el borrador remitido el 2 de diciembre. Las reglas del procedimiento se citan con **B** (respaldo documental en borrador), **C** identifica acuerdos o invariantes ya sustentados en su contexto anterior, **D** identifica una decisión de diseño propuesta y **P** identifica una definición pendiente. La vigencia institucional, el alcance de sustitución y la fecha de corte requieren versión controlada.

## 1. Dirección funcional

Una sola entrada **Nueva misión de trabajo**, una bandeja por responsabilidades y un ciclo común. La persona solicitante identifica a quién representa, en qué actuación y qué servicios requiere. La plataforma aplica formularios, guías, requisitos, permisos y reglas de elegibilidad por línea de trabajo, materia, programa, etapa y servicio, conforme a sus vigencias. La unificación operativa mantiene la independencia de los equipos técnicos y la reserva por línea y encargo. El flujo general de representación judicial de IRIS queda fuera del alcance de la radicación y reparto de misiones. [AAJ-PXX, lineamientos iniciales y §§1.4.2–1.4.6, 1.4.34–1.4.38](<../../Documentos Fuente/PROCEDIMIENTO_AJUSTADO_NUEVA_DIRETRIZ_DNDP_2 de Dic.docx>).

El cambio principal frente al aplicativo es doble. La **verificación regional antes de asignar** se vuelve una etapa común. La **verificación de calidad antes de emitir** alcanza a los informes forenses de las misiones bajo AAJ-PXX. En la línea base anterior, la asignación de Investigación puede dispararse al radicar y la entrega ordinaria de Víctimas bajo P06/F171 puede cerrar sin revisión final. La activación de AAJ-PXX, especialmente para Víctimas, requiere conciliar la guía, el producto, la reserva de contenido y el régimen de transición. [Línea base de reglas](02_REGLAS_DE_NEGOCIO_SIGIP_DP.md) · [Incremento funcional de octubre](30_INCREMENTO_FUNCIONAL_PERSISTENTE_2026_10_16.md).

### 1.1 Clasificación de la misión

| Dato | Regla de captura y uso | Estado y fuente |
| --- | --- | --- |
| **Línea de trabajo** | Catálogo institucional con cuatro líneas del borrador: defensa técnica, atención y representación judicial de víctimas, defensa técnica en asuntos de carácter público y representación judicial en asuntos de carácter privado. Registrar una línea por misión. Un caso puede tener misiones de líneas distintas, con equipos y permisos independientes. | B/D · AAJ-PXX, lineamientos iniciales y §§1.4.2–1.4.3. |
| **Materia de la actuación** | Clasificación jurídica independiente. Capturar Penal, Civil y las demás materias habilitadas por catálogo. Un caso penal con representación de víctimas combina materia penal y línea de víctimas. Usar la materia para validar el identificador judicial. | B/D · AAJ-PXX §1.4.24. |
| **Área o programa y etapa procesal** | Registrar ambos en la misión y conservarlos hasta la entrega. Las opciones dependen de la combinación habilitada. La línea de víctimas puede intervenir antes del incidente de reparación integral. | B · AAJ-PXX, lineamientos iniciales y §§1.4.2 y 1.4.24. |
| **Servicio y especialidad** | Investigación de campo, peritaje, servicio técnico-científico o laboratorio son tipos de servicio. El catálogo define la especialidad, las actividades, la cobertura y los soportes por ítem. La misión es el instrumento que contiene el encargo. | B/D · AAJ-PXX, glosario, §§1.4.8–1.4.11 y act. 2. |
| **Entradas «Civil / Penal / Víctimas»** | Usarlas como opciones de entrada solo si se ratifica su alcance. Penal exige precisar si se actúa para defensa o víctimas. Civil puede sugerir la línea de asuntos privados cuando corresponda. Víctimas preselecciona su línea y pide la materia. Debe poder accederse a asuntos de carácter público por una opción expresa o por su clasificación en el formulario. Validar la combinación en servidor. | D/P · Reunión referida por el usuario, sin acta aportada. |

### 1.2 Datos y alcance de cada registro

- **Caso.** Sistema y jurisdicción de origen, tipo y valor literal del identificador judicial, autoridad y contexto procesal. Para penal, SPOA de exactamente 21 dígitos, sin puntos ni espacios y almacenado como texto. Para otras materias, radicado de la actuación según catálogo. Un mismo SPOA puede vincular varias misiones. Una coincidencia no otorga acceso a las misiones de otra línea.
- **Solicitud o misión de trabajo.** Identificador interno estable, canal y fecha efectiva de recepción, solicitante OSNDP y su regional, línea, materia, programa, etapa, objeto, hipótesis cuando proceda, personas vinculadas, prioridad, audiencia o plazo judicial si aplica, historial y número institucional cuando se radica. Capturar el solicitante autenticado y el titular vigente por separado para soportar sustituciones documentadas.
- **Ítem.** Servicio y versión, especialidad, actividades solicitadas, territorio real de ejecución, perfil de requisitos, responsable y reloj propios. Una misión puede incluir varios ítems compatibles con su línea. Ejecución, revisión y devolución de uno preservan los estados y las versiones de los demás. La solicitud muestra sus pendientes por ítem y admite un resultado mixto.
- **Asignación.** Persona, equipo, regional ejecutora, vigencia, criterios aplicados, candidatos y exclusiones, política y motivo de excepción cuando corresponda. Conservar el historial de reasignaciones y el expediente de origen si hay remisión.
- **Persona vinculada.** Rol procesal, nombre registral e identitario cuando corresponda, relación familiar y datos de apoyo estrictamente necesarios. En Víctimas, conservar vínculos de víctima directa e indirecta, hecho y núcleo. Capturar variables diferenciales por autorreconocimiento para el fin previsto y limitar su edición y exposición.
- **Documento y actuación.** Documentos de solicitud, respuesta a requerimientos, informes, verificaciones, comunicaciones y archivo con tipo, versión, autor, fecha, ítem, referencia al repositorio, integridad y acceso. Registrar por separado la versión de un informe corregido, el informe complementario y el número de expediente SGDEA.

El modelo propuesto tiene respaldo **B/D** en AAJ-PXX §§1.4.2, 1.4.6, 1.4.12, 1.4.19, 1.4.24–1.4.29 y actividades 1–3. [Modelo previo y requisitos de Víctimas](23_VALIDACION_DOCUMENTAL_VICTIMAS_2026_10_08.md).

## 2. Ciclo operativo propuesto y controles por actividad

El PAG es el Profesional Administrativo y de Gestión. **PAG regional** en la tabla incluye la persona formalmente designada por la Defensoría Regional, dentro de su delegación y alcance. **OSNDP** es el Operador del Servicio Nacional de Defensoría Pública que solicita el apoyo. Las acciones, estados y controles de SIGIP son D cuando el borrador deja su implementación abierta.

| Act. | Actividad y responsable en el borrador | Control, registro y punto de automatización |
| --- | --- | --- |
| 1 | **Recibir.** OSNDP presenta y PAG regional recibe. | Formato Misión de Trabajo, SGDEA, correo institucional u otra herramienta autorizada. Registrar fecha/canal de recepción y origen. Un envío repetido por el mismo canal u otra vía requiere cotejo con la constancia original. En SIGIP, el solicitante puede guardar borrador y enviar al circuito regional. |
| 2 | **Verificar.** PAG regional. | Verificar línea, servicio, especialidad, territorio, disponibilidad, carga y criterios de acceso. Propuesta: checklist de admisión y explicación de candidatos. Una inconsistencia formal puede generar una devolución inicial al OSNDP si se autoriza en el procedimiento, con la misma identidad interna y nueva versión. |
| 3 | **Radicar y asignar.** PAG regional. | Registrar en Control de Misiones de Trabajo y SGDEA, luego confirmar la asignación y notificar al OSNDP. Propuesta: reparto asistido con recomendación explicable y confirmación humana regional. Registrar destinatario, hora y evidencia de asignación. Si falla la radicación externa, conservar la operación pendiente de conciliación. |
| 4 | **Recibir y analizar lo asignado.** Investigador o perito. | Dejar constancia de la revisión del objeto, alcance, actividades y suficiencia del expediente. Si hay información suficiente, continuar a 6. Si falta información o acceso a soportes, abrir act. 5 conservando el encargo y el responsable. |
| 5 | **Requerir subsanación.** Investigador/perito requiere al OSNDP, quien responde. | Requerimiento, comunicación y anexos versionados en SGDEA. El borrador concede cinco días hábiles. Al vencer, el ejecutor registra si puede continuar total o parcialmente en 6. Si no es viable, pasa a 10 con constancia de la imposibilidad. |
| 6 | **Ejecutar labores.** Investigador o perito. | Guía y formatos de especialidad, actuaciones, soportes, Control de Misiones e Informe Forense. Registrar por actividad lo realizado, pendientes y resultados. Cuando aplique, referenciar cadena de custodia, autorizaciones, apoyos, coordinación de contactos y protección de datos. Abrir comisión (7–8) o prórroga (9) según necesidad. |
| 7 | **Solicitar comisión o desplazamiento.** Ejecutor. | Referenciar solicitud y agenda en la herramienta oficial, Misión de Trabajo, AD-P04 y TH-F70 según corresponda. Registrar coordinación previa y salida dentro de la sede cuando aplique. |
| 8 | **Verificar requisitos de comisión.** El texto cita al superior inmediato, la columna de responsable indica PAG regional o designado. | Confirmar autoridad y delegación. Evidenciar revisión de objeto, términos, itinerario, agenda y coordinación. Si cumple, vuelve a ejecución. Si hay observaciones, vuelve a solicitud de comisión. |
| 9 | **Solicitar prórroga.** Ejecutor al OSNDP con copia al PAG regional. | Registrar justificación, envío SGDEA previo al vencimiento, decisión en Control de Misiones y vencimiento autorizado. Una vez, hasta el término inicial según el borrador. Confirmar quién formaliza la decisión. La solicitud pendiente conserva el término original. Retorna a 6. |
| 10 | **Elaborar y someter informe.** Investigador o perito. | Informe Forense y anexos, control de misiones, remisión a revisión por correo institucional según el borrador y archivo de evidencia. Registrar actividades ejecutadas y no ejecutadas, gestiones, hallazgos y motivos, incluso cuando el encargo resultó inviable. |
| 11 | **Verificar calidad.** PAG regional. | Visto bueno documentado mediante formato de Verificación de Calidad del Producto por versión. Aprobar para envío o devolver. Revisar metodología, suficiencia, claridad, guías/formatos aplicables, enfoques y privacidad, respetando la autonomía técnica del autor. |
| 12 | **Ajustar el informe.** Investigador o perito. | Registrar la respuesta a observaciones y entregar nueva versión dentro de los tres días hábiles siguientes a la devolución, según el borrador. Vuelve a 11 y conserva el informe anterior y su evidencia. |
| 13 | **Remitir al OSNDP.** Investigador o perito. | Enviar la versión verificada y sus anexos mediante comunicación oficial SGDEA. Guardar identificador de comunicación, fecha, destinatario, versión y evidencia de remisión. El visto bueno habilita el envío. |
| 14 | **Conformar expediente electrónico.** Investigador o perito. | Incorporar en SGDEA solicitud, comunicaciones, anexos, informes, verificaciones y soportes que correspondan. Registrar expediente, inventario, referencias documentales y confirmación de archivo. Coordinar el cierre documental con Gestión Documental. |
| 15 | **Evaluar necesidad de sustentación.** Investigador o perito. | Registrar citación, modalidad y decisión de si requiere comparecencia. Si el desplazamiento es fuera de la ciudad, tramitar 7–8 antes de 16. Sin audiencia requerida, terminar el circuito según el borrador. |
| 16 | **Asistir a audiencia.** Investigador o perito. | Control de Audiencias, modalidad, fecha, resultado y constancia incorporada al expediente electrónico. Conservar fecha de entrega del informe aunque el trámite de audiencia termine después. |

Fuente **B** para la secuencia y los responsables: [AAJ-PXX, tabla de actividades 1–16 y §1.4.22](<../../Documentos Fuente/PROCEDIMIENTO_AJUSTADO_NUEVA_DIRETRIZ_DNDP_2 de Dic.docx>). El anexo gráfico aportado es una plantilla de flujograma. La tabla de actividades permite construir el siguiente recorrido funcional **D**.

```mermaid
flowchart TD
    A[Recepción y verificación regional] --> B[Radicación y asignación]
    B --> C[Análisis del ejecutor]
    C -->|Suficiente| E[Ejecución]
    C -->|Faltantes| D[Subsanación por el OSNDP]
    D -->|Respuesta suficiente o ejecución viable| E
    D -->|Sin subsanación y ejecución inviable| F[Informe con constancia]
    E --> F
    F --> G[Control de calidad regional]
    G -->|Devuelto| H[Ajuste y nueva versión]
    H --> G
    G -->|Visto bueno| I[Remisión oficial al OSNDP]
    I --> J[Expediente en SGDEA]
    J -->|Requiere sustentación| K[Audiencia y soportes]
    J -->|Sin audiencia requerida| L[Cierre]
    K --> L
```

### 2.1 Estados y transiciones para diseño

| Unidad | Progresión propuesta **D** | Restricción de transición |
| --- | --- | --- |
| Ingreso de misión | Borrador → Recibida → En verificación regional → Verificada para radicar y asignar. | Solo el titular edita el borrador. La verificación deja actor y lista de controles. Si se habilita corrección inicial, vuelve a verificación con nueva versión y el identificador interno original. |
| Reparto por ítem | Pendiente de radicación/asignación → Asignado → En análisis. Alternativa: Pendiente de decisión regional por falta de candidato. | Exigir constancia o confirmación institucional de radicación según el contrato SGDEA. Excepción motivada permite remisión, designación autorizada o comunicación de imposibilidad con soporte. |
| Trabajo por ítem | En análisis → En ejecución o En subsanación. En subsanación → En ejecución o Preparación de informe con constancia. | Conservar ejecutor y rastro del requerimiento. La comisión y la prórroga son trámites asociados con su ciclo propio. |
| Informe por ítem | En revisión de calidad → En ajuste o Verificado pendiente de envío. En ajuste → En revisión de calidad. | El revisor actúa sobre la versión sometida. Una nueva versión vuelve a requerir visto bueno. Rechazar decisiones duplicadas o concurrentes sobre una versión obsoleta. |
| Entrega y archivo | Verificado pendiente de envío → Remitido pendiente de archivo → Archivado. Audiencia pendiente o realizada cuando aplique. | Remisión y archivo tienen evidencias propias. Cerrar el ítem cuando estén documentados los hitos exigibles y se registre la audiencia si corresponde. Mantener visible el evento de entrega y su oportunidad. |

Cada transición se ejecuta y autoriza en servidor con identidad, alcance, versión esperada, hora, motivo y evidencia. La bandeja de la misión agrega los ítems y muestra avances parciales. Conserva resultado de trabajo completo, parcial o inviable, independiente del cumplimiento de plazo y del estado del expediente. El alcance exacto de cierre cuando llega una citación posterior requiere decisión documental.

## 3. Hallazgos sobre los tres ajustes señalados

| Solicitud | Evidencia y contraste | Traducción a SIGIP-DP |
| --- | --- | --- |
| **Aclaraciones o documentos incompletos** | El borrador, actos 4–5, encarga al investigador **o perito asignado** requerir al OSNDP la información o documentación. Concede **5 días hábiles**. El SD-P03 anterior, act. 5, ya permitía pedir documentos adicionales o permisos de enlaces. SD-P06 act. 5 e I14 §3.2.3 contemplaban subsanación pericial y cinco días en el instructivo, dirigidos al PAG en ese régimen, con inicio de cómputo desde la radicación completa. La observación 11 del documento de revisión funcional trata la devolución **previa** del PAG al defensor, y la observación 4 menciona aclaraciones en general. | Agregar **Solicitar aclaración o documentos** al detalle del encargo asignado. Asignar al OSNDP la tarea **Responder requerimiento** con fecha límite, aclaración y soporte. Resolver respuesta, vencimiento y viabilidad sin borrar la solicitud ni volver a repartir. |
| **Devolución de informe, causales y término** | AAJ-PXX, actos 11–12, prevé devolución al autor y **3 días hábiles siguientes a la devolución** para ajustar. §1.4.18 enumera criterios de revisión. Ni el borrador ni las dos observaciones revisadas enuncian un catálogo institucional de cuatro causales. SD-P03 actos 11 y 13 aluden a observaciones y al formato F82. HU-25 pide observación en la devolución del informe. HU-18 propone una lista para errores de la **solicitud inicial**. Ajustes v2 §3.1 menciona informe incompleto y una causal libre del reporte de problemas, dos contextos distintos. | Agregar lista desplegable versionada, detalle obligatorio de lo que debe corregirse, evidencia y plazo propio. Solicitar formato controlado de Verificación de Calidad y catálogo. Las cuatro categorías propuestas abajo sirven para validación funcional. |
| **Numeración de la MT** | Ajustes v2 §3.3 solicita **`2026-XXXXX`**, con año primero y cinco dígitos después. Allí `MT-2026-0001` identifica un **reporte de problema**, mientras la misión demo era `INV-2026-0001`. El F04 v7 histórico muestra `MISIÓN DE TRABAJO No. 2023-0001`. AAJ-PXX §1.4.24 ejemplifica **`2026-00001`** y §1.4.19 usa un sufijo para el informe complementario sobre el número de expediente SGDEA, por ejemplo `2026-00001-1`. La petición del prefijo «MT» proviene de la reunión referida. | Preservar `AAAA-NNNNN` como estructura acreditada. Si se ratifica el prefijo como presentación, usar por ejemplo **`MT 2026-25656`** y mantener el valor SGDEA conforme al contrato. Confirmar si la grafía oficial es `MT2026-25656`, `MT-2026-25656` u otra, el ámbito de la secuencia y quién la emite. |

### Fuentes del contraste

[Borrador AAJ-PXX](<../../Documentos Fuente/PROCEDIMIENTO_AJUSTADO_NUEVA_DIRETRIZ_DNDP_2 de Dic.docx>) · [Observaciones de revisión funcional](<../../Documentos Fuente/Observaciones/Observaciones para revisión funcional del aplicativo.docx>) · [Ajustes v2](<../../Documentos Fuente/Observaciones/Ajustes desarrollo reparto misiones_Investigación_v2.docx>) · [SD-P03 v10](<../../Documentos Fuente/Reparto misiones de trabajo investigadores/Levantamiento de información/3. SD-P03 (6).pdf>) · [F04 v7](<../../Documentos Fuente/Reparto misiones de trabajo investigadores/Levantamiento de información/4. SD-P03-F04 Misión de Trabajo V7 (1).doc>) · [SD-P06, I14 y respuesta de Víctimas](23_VALIDACION_DOCUMENTAL_VICTIMAS_2026_10_08.md) · [HU originales, matriz](06_MATRIZ_TRAZABILIDAD_32_HU.md).

### 3.1 Contrato de subsanación documental

1. El ejecutor asignado selecciona el ítem, señala los campos, documentos o permisos faltantes, describe qué se requiere y vincula soportes y comunicación oficial. El OSNDP titular recibe una tarea y puede responder con texto, nuevas versiones de anexos o referencias. El ejecutor verifica suficiencia y conserva ambas versiones.
2. La respuesta suficiente habilita la ejecución. Registrar respuesta parcial y faltantes sin renovar automáticamente el plazo. Ante vencimiento sin subsanación, mostrar al ejecutor las decisiones **Continuar totalmente**, **Continuar parcialmente** o **Elaborar informe con constancia de imposibilidad**. Exigir motivo, gestiones y actividades afectadas. La tercera decisión conserva los pasos de revisión, envío y archivo. Si el alcance restante es viable, el trabajo continúa y el informe documenta sus límites.
3. Los cinco días corresponden al requerimiento del ejecutor, posterior al reparto. Propuesta **D/P**: usar la fecha efectiva de comunicación registrada como hito verificable, computar a partir del día hábil siguiente y alertar al vencer. Validar con el área el hito formal, el efecto sobre el reloj de ejecución, el tratamiento de respuestas parciales o tardías y los requerimientos sucesivos. Registrar cada reloj y decisión con su evidencia. Evitar cancelación, reasignación o reinicio automáticos.
4. Distinguir la devolución inicial de una solicitud por PAG, el requerimiento documental por el ejecutor y la devolución de un informe por calidad. Cada acción tiene destinatario, evento, permisos, catálogo y versión propios. El reporte genérico de problemas permanece como actuación de seguimiento cuando corresponda.

### 3.2 Contrato de devolución del informe

El revisor autorizado elige una causal principal, identifica los puntos concretos por corregir y registra el formato o constancia de verificación. La versión devuelta queda identificada y se notifica al autor. El ejecutor responde con una nueva versión vinculada y la somete al mismo control de calidad. El servidor registra tanto la devolución como el vencimiento de ajuste. Ante mora, conserva el requerimiento abierto y lo señala al responsable. Validar escalamiento y efecto de una segunda devolución, sin renovar el término de ejecución por el solo hecho de devolver.

**Cuatro opciones D para validar contra el formato institucional, P para activación.**

| Opción propuesta | Cuándo se usaría |
| --- | --- |
| Metodología o soporte técnico insuficiente | Los métodos, fuentes, análisis o sustentación técnica requieren aclaración o complemento. |
| Cobertura insuficiente de las actividades | Falta responder una labor del objeto o motivar su ejecución parcial o imposibilidad. |
| Claridad, precisión o redacción | El informe requiere ajustes de coherencia, precisión conceptual, comprensión o redacción. |
| Incumplimiento de guía, formato o lineamiento institucional | Faltan anexos, formato aplicable, controles de protección de datos o enfoques exigibles. |

Son agrupaciones derivadas de §1.4.18 y act. 11, sujetas a los nombres oficiales, a su obligatoriedad y a si se permite señalar más de una. Si un motivo se retira, conservar código, descripción y vigencia de la versión usada. La conformidad se registra para la versión exacta del informe. El control de calidad respeta la independencia del análisis y las conclusiones de su autor.

### 3.3 Contrato de identidad y consecutivo

Conservar identificadores distintos para caso judicial, misión, ítem, expediente SGDEA, comunicación, informe y requerimiento. Asignar identidad interna al recibir y registrar el número institucional en la radicación formal. En caso de generación interna autorizada, usar secuencia transaccional y unicidad por serie y año según el ámbito institucional, fecha de Bogotá, idempotencia y control del paso de año. Si el número viene de SGDEA, consumirlo y conciliarlo con una clave externa única. Buscar por número, identificador anterior y radicado judicial, respetando permisos. Conservar números y documentos históricos de `INV`, de Víctimas y de reportes `MT`; definir alias donde el buscador pueda tener colisiones.

## 4. Políticas comunes y particularidades que deben configurarse

### 4.1 Reparto, continuidad y segregación

- El PAG regional documenta la verificación y confirma el reparto conforme a la política y su delegación. El motor primero filtra línea/equipo, conflicto de interés, especialidad y habilitación, territorio, disponibilidad/novedades, requisitos del programa y demás condiciones vigentes. Luego ordena por carga, última asignación y desempate estable como propuesta D. Antes de confirmar, recalcula elegibilidad y carga bajo protección transaccional. Conserva recomendación, confirmación o excepción, candidatos, exclusiones, métricas, desempate y regla aplicada. No hay selección de ejecutor para el solicitante.
- La separación de equipos por línea alcanza a personas con varias funciones y al acceso a documentos en todas las vías. Excluir del reparto a quien ya tenga una asignación simultánea incompatible o presente conflicto. Verificar si la exclusividad impide integrar varios equipos a la vez o únicamente la asignación simultánea entre líneas, y definir cómo registrar conflictos históricos en el mismo proceso. La excepción de reparto exige autorización y soporte, sin dispensar reserva, conflicto ni habilitaciones obligatorias.
- Sin candidato, el PAG regional recibe una cola con motivo y plazo visible. Documentar remisión o alternativa, o comunicar al OSNDP la imposibilidad motivada y cerrar esa decisión con evidencia. La persona Defensora Regional tiene dirección operativa y facultad de designación directa en los términos de las directrices que se expidan. Central consolida y orienta. El borrador traslada a la Regional Bogotá las tareas operativas que hoy adelanta el nivel central. Parametrizar competencias y suplencias con vigencia.
- Una remisión crea una actividad vinculada con territorio, motivo, actividades realizadas y pendientes y contexto imprescindible. La regional receptora valida y asigna. Mantener el antecedente de octubre de remisión regional directa sin nueva solicitud del defensor, sujeto al alcance institucional de las delegaciones y al acceso en destino.
- Reasignar ejecutor exige causa, autorización, soporte y preservación del trabajo existente. Sustituir OSNDP cambia el titular autorizado con fecha, referencia y aviso al ejecutor. Una ampliación de labores conserva el caso y crea un encargo o versión vinculada según el punto de corte funcional. En la continuidad pericial de Víctimas aplicar el antecedente del mismo perito cuando siga elegible, salvo excepción autorizada. Un informe complementario del mismo encargo lleva su propia referencia y no equivale a corregir una versión devuelta.

Las reglas de reparto se apoyan en AAJ-PXX §§1.4.3–1.4.4, 1.4.26 y 1.4.30–1.4.36 y actividades 2–3, con antecedentes y decisiones **B/C/D/P**. [Remisión regional en octubre](28_REVISION_REUNIONES_OCTUBRE_Y_CIERRE_DE_INQUIETUDES.md#remisión-y-actividades-en-otra-regional) · [Respuesta histórica #112](<../../Documentos Fuente/RV__SUGERENCIAS_PARA_PRÓXIMA_REUNIÓN_CON_GRUPO_DE_TRANSFORMACIÓN_DIGITAL_-_PROYECTO_REPARTO_GID/3. respuestas segundo documento %23112 Reparto GID.docx>).

### 4.2 Términos con evidencia y vigencia

| Reloj | Base del borrador **B** | Diseño propuesto y definición pendiente |
| --- | --- | --- |
| Asignación | Máximo **3 días hábiles**. Atención inmediata en situaciones excepcionales de derechos humanos u órdenes judiciales. Glosario y §1.4.15. | Conservar recepción, radicación formal y asignación como tres eventos. Confirmar cuál inicia el cómputo cuando difieren, y cómo incide una devolución inicial. Medir demora desde recepción aunque exista otro hito oficial. |
| Ejecución | Desde asignación, máximo de **25 hábiles** para campo y utilidad pública y **45 hábiles** para labores periciales. Orden judicial debidamente notificada puede exigir plazo inferior. §§1.4.16–1.4.17. | Aprobar matriz por servicio, incluidos técnico-científicos y laboratorio. Distinguir fecha legal, compromiso operativo y fecha de audiencia. Mostrar advertencia si el plazo supera la audiencia. Aplicar prioridad con fuente y justificación. Ratificar utilidad pública y calendario frente a antecedentes. |
| Subsanación de solicitud | **5 hábiles** para el OSNDP. Act. 5. | Guardar término propio y consultar efecto de la espera en ejecución. Registrar la decisión después del vencimiento. |
| Ajuste de informe | **3 hábiles siguientes** a la devolución. Act. 12. | Término por evento y versión. Preservar la fecha de primera entrega y la de corrección. Registrar mora y escalamiento según política. |
| Prórroga | **Una vez**, hasta el término inicial, solicitada justificadamente al OSNDP antes de vencer, con copia al PAG. Act. 9. | Cambia el vencimiento con decisión autorizada. Confirmar quién concede, plazo de respuesta, qué evento consume el cupo, efecto de la orden judicial y coexistencia con régimen anterior. |
| Novedad administrativa | Suspensión anticipada de reparto de **25/45 hábiles**, según el tipo de labor. §1.4.26. | Catalogar novedad, vigencia, fuente y efecto. Separar exclusión de nuevos encargos de reasignación o continuidad de los activos. |

Guardar cada fecha con evento inicial, zona `America/Bogota`, tipo de día, calendario institucional versionado, política aplicable, vencimiento y decisión posterior. Probar festivos, fin de semana, cambio de vigencia y hora de corte. El semáforo da cuenta de cada reloj. La fecha de audiencia no equivale por sí sola a un término judicial. El 25/45 calendario de SD-P03, la referencia de 15 calendario de utilidad pública, los 40 hábiles de I14 y otros valores de reunión son antecedentes sujetos a transición. Registrar reglas por régimen, vigencia y ámbito, sin recalcular fechas históricas por un cambio de configuración.

### 4.3 Calidad, reserva y archivo

- Verificación inicial de la solicitud y control del informe son decisiones diferentes. Vincular la verificación aprobada a su versión, revisor delegado, fecha, formato y evidencia. En informes parciales o de imposibilidad, verificar que se documenten las gestiones, los resultados y las labores pendientes antes de comunicar y archivar.
- **Conflicto que condiciona la activación en Víctimas.** AAJ-PXX §§1.4.18 y 1.4.22 y actos 10–13 exigen verificación técnica del informe antes de emitir. La respuesta escrita de Víctimas C.6 reserva el contenido del F171 al RJV y al perito asignado y limita al PAG a metadatos. Conservar esa reserva en registros del régimen anterior. Para informes nuevos bajo AAJ-PXX, el área y Gestión Documental deben identificar qué producto se verifica, quién puede acceder a qué versión y cómo se trata el contenido reservado. La revisión requiere una autorización expresa y delimitada, o una modalidad de verificación autorizada compatible con la reserva. No ampliar acceso por el solo hecho de compartir bandeja o rol.
- Vincular la entrega oficial en SGDEA y la conformación del expediente con sus identificadores y evidencias. El envío para revisión interna y la remisión oficial son eventos distintos. Propuesta D de transición: constancia registrada por actor autorizado del trámite externo mientras se contrata la integración, con estado de evidencia declarada o confirmada. Un correo, archivo interno, enlace SharePoint o referencia IRIS por sí solo no acredita radicación, remisión o archivo en SGDEA.
- Conservar versiones y referencias con autorización por línea, ítem, titular, asignación y fase. Auditar acceso y descarga, validar tipo, tamaño e integridad, aplicar análisis antimalware según entorno y reservar narraciones, imágenes, ubicación protegida y anexos. En comunicaciones y reportes usar datos mínimos, sin reproducir contenido sensible. Gestión Documental define repositorio, retención, inventario y cierre. Un registro autenticado de verificación debe identificarse como tal mientras se decide firma institucional.

El tratamiento documental reúne evidencia y decisiones **B/C/D/P** de AAJ-PXX §§1.4.5–1.4.9, 1.4.14, 1.4.18–1.4.19, 1.4.22, 1.4.24–1.4.29 y actividades 10–16. [Respuesta escrita de Víctimas, sección C.6](<../../Documentos Fuente/Victimas/DEFENSORIA DEL PUEBLO.docx>).

### 4.4 Control regional diario y consolidación

El Control de Misiones debe poder reconstruir cada hito con fecha, origen, responsable y regional ejecutora sin volver a digitarlo. Propuesta **D** para el tablero regional y el consolidado nacional de §§1.4.32–1.4.38.

| Medida | Unidad y criterio de cálculo propuesto |
| --- | --- |
| Ingreso y asignación | Misiones recibidas e ítems efectivamente asignados en el periodo, por separado. Oportunidad de asignación sobre ítems asignados con plazo evaluable, comparando la primera asignación efectiva con su vencimiento. Mostrar los ítems aún pendientes y vencidos en otro contador. |
| Carga operativa | Ítems con asignación activa al corte, por titular técnico y regional ejecutora. Reportar aparte carga en análisis, ejecución, subsanación y ajuste. Cada asignación cerrada por reasignación se conserva como evento histórico. |
| Entrega y corrección | Comparar el hito definido para cumplimiento de ejecución con su término aplicable. Mostrar por separado primer informe sometido, devolución, corrección, visto bueno y remisión. Informar cantidad de ítems con devolución y número de ciclos de ajuste como medidas distintas. |
| Resultado, archivo y audiencia | Contar ítems con informe completo, parcial o de imposibilidad, expedientes pendientes de confirmación, y audiencias programadas y realizadas. Los informes complementarios conservan su vínculo y se cuentan como productos. |
| Exportación | Incluir corte, periodo, filtros, definición de indicadores y ámbito. Autorizar detalle regional por expediente y consolidar a nivel nacional con datos mínimos. Confirmar qué campos exige el formato institucional antes de sustituir hojas existentes. |

## 5. Observaciones para completar el procedimiento y sus formatos

| Apartado | Precisión solicitada para automatizar |
| --- | --- |
| Inicio, líneas y verificación | Adjuntar flujograma diligenciado y matriz línea/materia/programa/servicio/equipo. Precisar qué debe verificar el PAG en admisión, quién devuelve una solicitud sin radicar y cuándo inicia el reloj de reparto. Aclarar tratamiento de solicitudes por correo, SGDEA y SIGIP para evitar duplicados. |
| Actos 2–3 y §§1.4.34–1.4.36 | Indicar quién confirma una recomendación, cuáles designaciones son directas, delegaciones y suplencias, qué puede editar el PAG y cuándo procede remisión, reasignación o cierre por falta de capacidad. Precisar recepción por la regional de destino y alcance de Bogotá frente al nivel central. |
| Actos 4–5 | Precisar soporte, evento inicial de los cinco días, efecto sobre ejecución, tratamiento de respuesta parcial/tardía y registro de la decisión de continuar o emitir constancia. |
| Actos 7–9 y 15 | Alinear quién verifica y autoriza desplazamiento, aprobación de prórroga y cierre si luego hay audiencia. Precisar cuáles evidencias son suficientes desde la herramienta institucional. |
| Actos 10–14 | Entregar checklist, causales controladas y formato de verificación. Homologar `AAJ-PXX-F82006` citado en §1.4.9 con `AAJ-PXX-F` genérico del cuadro. Precisar tratamiento de PDF, anexos sensibles, acceso para revisión de Víctimas y soporte formal de entrega y archivo. |
| Metadatos, estadísticas y formatos | Confirmar serie, prefijo, numeración y autoridad en SGDEA. Entregar formatos controlados de Misión de Trabajo, Informe Forense, Verificación de Calidad, Control de Misiones, Control de Audiencias y Entrega a Archivo. Completar cruce con F04/F06/F82/F147 y F163/F164/F171, indicando cuáles continúan, se sustituyen o solo se conservan para históricos. |
| Operación regional y seguimiento | Especificar registro diario regional y consolidación nacional, acceso de supervisión por alcance, informes agregados y fuente oficial de cada indicador. Definir cómo registrar comité de seguimiento y acta SQ-F14, cadena de custodia, contactos protegidos y comisiones según aplique. |

La ficha de decisiones, el contraste de las fuentes complementarias, la matriz de 32 HU y los criterios de aceptación están en [42 — Trazabilidad y backlog de transición](42_TRAZABILIDAD_Y_HU_AAJ_PXX_2026_12.md).

## 6. Confirmaciones de Investigación para el corte de pruebas del 4-dic-2026

La fuente funcional es [respuestas.docx](<../../Documentos Fuente/respuestas.docx>), puntos 1 a 3 de Investigación, contrastada con AAJ-PXX. El estado **C funcional** de estas respuestas acredita la definición para pruebas. La vigencia institucional del procedimiento, los perfiles y los formatos continúa en la matriz de decisiones.

| Regla | Fuente y estado | Aplicación |
| --- | --- | --- |
| Término de asignación | C funcional, §1.4.15 | Máximo tres días hábiles desde la recepción. Protección de derechos humanos u orden judicial con referencia oficial se marca de atención inmediata desde el instante de recepción y precede al trámite ordinario en la bandeja. Se conserva la verificación del PAG y la explicación del reparto. |
| Término de ejecución | C funcional, §§1.4.16–1.4.17 | Desde la asignación. 25 días hábiles para campo y utilidad pública, 45 para peritajes. Una fecha judicial inferior prevalece y se conserva el término general de referencia. Una prórroga administrativa queda limitada por la fecha judicial registrada. |
| Bloqueo por novedad | C funcional, §1.4.26. D para suministro inicial de datos | Excluir una nueva asignación al alcanzar 25 o 45 hábiles antes del inicio de una novedad aplicable. La exclusión conserva su motivo y la versión del registro. Una novedad con fecha final se considera hasta ese día inclusive. La operación se aplica por tipo de labor sin modificar encargos ya asignados. La autoridad y el canal institucional de actualización continúan pendientes. |
| Reparto | C funcional, §§1.4.2–1.4.4 | Separación por línea, competencia técnica, especialidad, disponibilidad, carga, cobertura y conflicto. Los criterios de grado y un tope de seis misiones quedan fuera de la política de este corte. |
| Radicación de Víctimas en Atlántico | D de catálogo de admisión. P para matriz de cobertura | Atlántico se admite como territorio de solicitud AAJ-PXX si su referencia está publicada. La elegibilidad se determina con la cobertura vigente del perito y la verificación exige un perfil con alcance regional. La cobertura Caribe requiere definición propia. |
| Prórroga | C funcional en el acto 9; P para suplencia y ampliación de labores | Una solicitud motivada antes del vencimiento, por un máximo igual al término inicial. OSNDP decide. PAG regional registra la decisión en el Control de Misiones. La respuesta prevé suplencia del PAG, cuyo disparador y evidencias siguen pendientes. Esta confirmación trata de tiempo. El número y el punto de corte de ampliaciones de labores siguen pendientes. |
| Falta de capacidad y registro | C funcional para comunicación del PAG; P para las facultades de escalamiento | PAG comunica motivos y alternativas. La respuesta menciona Coordinación Central ante falta de capacidad; §§1.4.34–1.4.35 requieren precisar quién autoriza y quién ejecuta una designación. La devolución inicial antes del reparto también requiere definición. |
| Entrega y control | C funcional, actos 13–14 y §1.4.32 | El investigador o perito remite mediante comunicación oficial SGDEA y conforma el expediente. PAG regional registra a diario en el Control de Misiones. Nivel central consolida. Queda pendiente la plantilla controlada y la homologación F-147. |

La respuesta revisada cubre Investigación 1–3. Los catálogos de delitos y actividades, el formato oficial de control y las matrices y formatos de Víctimas conservan su estado pendiente.
