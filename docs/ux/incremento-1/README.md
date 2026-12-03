# Evidencia UX/UI de SIGIP-DP — primer incremento

Capturas de la aplicación real en Chromium, con identidades y datos ficticios del fixture existente. Servidores de inspección aislados: interfaz `127.0.0.1:5178`, API `127.0.0.1:4018`, `NODE_ENV=test`, `STORAGE_DRIVER=memory`, `ENABLE_PROVISIONAL_RULES=false`. No son capturas de Oracle ni una verificación de integración institucional.

Cada pareja utiliza el mismo perfil, datos iniciales, bandeja inicial y viewport, sin capturas de página completa ni desplazamiento. Las mediciones indican la coordenada vertical desde el inicio del documento, en píxeles CSS. El estado técnico del administrador se abre intencionalmente al entrar en la nueva interfaz.

- Escritorio amplio: 1440 × 900.
- Portátil: 1366 × 768.
- Móvil: 390 × 844.

Las capturas `antes-*.png` se tomaron antes de editar presentación. `antes-mediciones.json` conserva la medición original y `despues-mediciones.json` la medición posterior. Los borradores de revisión intermedios no forman parte de la comparación final.

## Comparación por perfil y tamaño

| Perfil                       | Tamaño   | Antes                                              | Después                                                |
| ---------------------------- | -------- | -------------------------------------------------- | ------------------------------------------------------ |
| Solicitante de Investigación | amplio   | [Antes](antes-demo-defensor-amplio.png)            | [Después](despues-demo-defensor-amplio.png)            |
| Solicitante de Investigación | portatil | [Antes](antes-demo-defensor-portatil.png)          | [Después](despues-demo-defensor-portatil.png)          |
| Solicitante de Investigación | movil    | [Antes](antes-demo-defensor-movil.png)             | [Después](despues-demo-defensor-movil.png)             |
| Investigador                 | amplio   | [Antes](antes-demo-investigador-amplio.png)        | [Después](despues-demo-investigador-amplio.png)        |
| Investigador                 | portatil | [Antes](antes-demo-investigador-portatil.png)      | [Después](despues-demo-investigador-portatil.png)      |
| Investigador                 | movil    | [Antes](antes-demo-investigador-movil.png)         | [Después](despues-demo-investigador-movil.png)         |
| PAG de Investigación         | amplio   | [Antes](antes-demo-pag-investigacion-amplio.png)   | [Después](despues-demo-pag-investigacion-amplio.png)   |
| PAG de Investigación         | portatil | [Antes](antes-demo-pag-investigacion-portatil.png) | [Después](despues-demo-pag-investigacion-portatil.png) |
| PAG de Investigación         | movil    | [Antes](antes-demo-pag-investigacion-movil.png)    | [Después](despues-demo-pag-investigacion-movil.png)    |
| Administrador técnico        | amplio   | [Antes](antes-demo-admin-amplio.png)               | [Después](despues-demo-admin-amplio.png)               |
| Administrador técnico        | portatil | [Antes](antes-demo-admin-portatil.png)             | [Después](despues-demo-admin-portatil.png)             |
| Administrador técnico        | movil    | [Antes](antes-demo-admin-movil.png)                | [Después](despues-demo-admin-movil.png)                |
| Solicitante de Víctimas      | amplio   | [Antes](antes-demo-rjv-amplio.png)                 | [Después](despues-demo-rjv-amplio.png)                 |
| Solicitante de Víctimas      | portatil | [Antes](antes-demo-rjv-portatil.png)               | [Después](despues-demo-rjv-portatil.png)               |
| Solicitante de Víctimas      | movil    | [Antes](antes-demo-rjv-movil.png)                  | [Después](despues-demo-rjv-movil.png)                  |
| Perito financiero            | amplio   | [Antes](antes-demo-perito-financiero-amplio.png)   | [Después](despues-demo-perito-financiero-amplio.png)   |
| Perito financiero            | portatil | [Antes](antes-demo-perito-financiero-portatil.png) | [Después](despues-demo-perito-financiero-portatil.png) |
| Perito financiero            | movil    | [Antes](antes-demo-perito-financiero-movil.png)    | [Después](despues-demo-perito-financiero-movil.png)    |
| PAG de Víctimas              | amplio   | [Antes](antes-demo-pag-victimas-amplio.png)        | [Después](despues-demo-pag-victimas-amplio.png)        |
| PAG de Víctimas              | portatil | [Antes](antes-demo-pag-victimas-portatil.png)      | [Después](despues-demo-pag-victimas-portatil.png)      |
| PAG de Víctimas              | movil    | [Antes](antes-demo-pag-victimas-movil.png)         | [Después](despues-demo-pag-victimas-movil.png)         |

## Repetir las capturas

Con el servidor de inspección aislado activo y su fixture inicial intacto, ejecutar desde `frontend`:

```bash
node test/ux/capture.js http://127.0.0.1:5178 despues
```

El ejecutor acepta únicamente loopback en 5178/5179. No restablece datos ni ejecuta operaciones del dominio. Para reproducir el «antes» se necesita el código previo al incremento; el ejecutor no revierte el repositorio ni sobrescribe una publicación.

La inspección complementaria de carga/error, filtros, teclado, conservación de contenido y volúmenes se automatiza en `frontend/test/browser/ux.spec.js`. Los recorridos existentes verifican radicación, confirmaciones, autorizaciones, reserva documental y separación de flujos.
