# SIGIP-DP

Sistema de Información para la Gestión Investigativa y Pericial de la Defensoría del Pueblo. Monolito React + Express con estrategias, estados y permisos separados para Investigación y Víctimas.

Repositorio: [shcampinof/reparto-misiones-dndp](https://github.com/shcampinof/reparto-misiones-dndp).

**Estado del 2 de diciembre de 2026:** el servicio de desarrollo utiliza **Oracle como único motor de persistencia**. Los formularios, reparto, documentos, borradores, auditoría y notificaciones están conectados al núcleo relacional. La transferencia de SQLite se verificó íntegramente y el servicio está activo en <http://172.31.76.190>, accesible por la red institucional/VPN.

El [informe 41](docs/sigip/41_ORACLE_UNICO_MOTOR_DEL_APLICATIVO.md) detalla la evolución 003, los datos conservados, pruebas reales, configuración y límites. El [informe 40](docs/sigip/40_ESTADO_ACTUAL_Y_SERVICIO_PRUEBAS.md) conserva el despliegue SQLite histórico. Los SQL 001/002 aplicados permanecen congelados.

El entorno conserva identidades sintéticas y políticas provisionales. Usar únicamente información ficticia. El alta institucional de SSO, correo, IRIS, SharePoint y antivirus siguen pendientes; migrar el motor no los activa ni ratifica reglas institucionales. La integración Entra está implementada, pendiente de configuración/activación según la guía 42.

## Ejecución

Requiere Node.js 24.11 o superior dentro de la serie 24, dependencias instaladas y acceso a un esquema Oracle de desarrollo con las evoluciones 001/002/003 y la importación ya verificadas. El arranque no migra el esquema ni crea semillas.

Para las identidades sintéticas existentes, copiar `.env.demo.example` a `.env` y completar credenciales Oracle únicamente en el archivo privado. No sustituir la configuración del servidor ya desplegado. Para un entorno sin cuentas sintéticas, usar `.env.example`; la integración de identidad institucional continúa pendiente.

```bash
cd backend
npm ci
npm start
```

Frontend de desarrollo en otra terminal:

```bash
cd frontend
npm ci
npm run dev
```

Valores nuevos: API `http://localhost:7860`; interfaz de desarrollo `http://localhost:5174`. El proceso publicado conserva su configuración anterior hasta la siguiente activación. En el servidor, Express sirve la interfaz compilada y Nginx publica la dirección privada. No se necesita mantener Vite abierto.

`STORAGE_DRIVER=oracle` es el valor predeterminado. SQLite sólo se admite en pruebas automatizadas con `NODE_ENV=test` y como fuente de la herramienta de transferencia; una caída de Oracle no cambia el motor. Los fixtures en memoria sirven para pruebas y demostraciones explícitas.

## Operación del servidor

```bash
systemctl --user status sigip-dp --no-pager
curl -fsS http://127.0.0.1:4000/api/ready
cd backend
npm run oracle:check
SIGIP_ENV_FILE=/home/RMTDEV/reparto-misiones-dndp/.env npm run oracle:runtime -- verify
```

Readiness debe informar `oracle-transactional`. `sigip-dp` es el servicio systemd de usuario habilitado con linger; cerrar SSH no detiene la aplicación. Nginx continúa como proxy y el acceso HTTP es de pruebas por red privada/VPN.

La copia SQLite histórica se conserva, pero no recibe operaciones nuevas. Las copias SQLite programadas están deshabilitadas para este servicio. El respaldo Oracle sigue diferido por la decisión documentada del usuario; la copia de transferencia no cubre operaciones futuras en Oracle.

Para otro entorno, seguir el procedimiento de la guía 41. `oracle:runtime` separa preflight, migración, importación y verificación; exige destino/hash explícitos para DDL, rechaza aplicaciones parciales y no sobrescribe un destino inicializado. Los comandos antiguos `oracle:migrate`/`oracle:init` remiten al procedimiento relacional. `deploy/linux/activate-oracle.sh` sólo activa una configuración ya migrada/verificada indicada en `SIGIP_ENV_FILE`.

## SSO Entra y publicación

Implementación y solicitud lista para TIC: [guía 42](docs/sigip/42_SSO_ENTRA_Y_PUBLICACION.md).
React usa MSAL/PKCE; Express valida access tokens de SIGIP API con JWKS y carga los
perfiles habilitados desde Oracle. La evolución 004 está preparada, no aplicada.
Faltan el registro API/scope/consentimiento, las cuentas piloto y el alta local de
perfiles. El servicio actual conserva el acceso sintético hasta completar el alta.

Variables privadas: `frontend/.env.local` (IDs, scope, retorno de desarrollo),
`frontend/.env.production.local` (retorno del compilado publicado en pruebas) y `.env` activo (API/Oracle).
`https://cliodev.defensoria.gov.co/` es el ambiente institucional de **pruebas**.
La URL institucional de producción está pendiente de confirmación. El nombre
`production` de Vite/Node se refiere al modo optimizado de ejecución, que también
se usa al publicar el ambiente de pruebas.
No incluir Secret ID ni Value. Comprobar sin imprimir valores:

```bash
node deploy/check-configuration.mjs
node deploy/check-configuration.mjs --production
```

Desarrollo nuevo: Vite `5174`, Express `PORT=7860`, proxy configurado mediante
`VITE_DEV_API_TARGET`, navegador con `VITE_API_BASE_URL=/api`. Publicación del compilado: Express
sirve frontend compilado y `/api` en un único puerto, con fallback SPA y 404 JSON
para API. `compose.yaml` publica `${HOST_PORT}:${PORT}` y fuerza `HOST=0.0.0.0`.
La guía explica compilación aislada, inicio, TLS directo, proxy confiable y pruebas.
No se reinició el proceso publicado ni se cambió su proxy durante esta entrega.

## Consolidación funcional e interfaz

La [consolidación del MVP](docs/sigip/41_CONSOLIDACION_MVP.md) registra los incrementos de entrega con prórroga pendiente y recálculo controlado cuando no hay candidato. Incluye sus pruebas con dobles y la validación Oracle en un entorno aislado que sigue pendiente; estos cambios no se presentan como desplegados ni como reglas institucionales ratificadas.

La interfaz incorpora [navegación y bandejas orientadas a tareas](docs/sigip/42_UX_UI_ORIENTADA_A_TAREAS.md) y [asistentes de radicación](docs/sigip/43_ASISTENTES_DE_RADICACION_UX.md) con instrucciones por paso, resumen de confirmación, soportes explícitos, borradores visibles y recuperación de errores. La documentación conserva la [evidencia comparativa y de publicación del frontend](docs/ux/radicacion/README.md). El despliegue visual tiene su propio registro y no implica la activación de SSO ni la publicación de todos los cambios del backend.

## Verificación

```bash
cd backend
npm run check
SIGIP_ENV_FILE=/ruta/configuracion-privada.env SIGIP_ORACLE_RUNTIME_LIVE=true node --test test/oracle/runtime-live.test.js

cd ../frontend
npm run lint
npm run format:check
npm run build
```

La suite real 003 usa SQL y restricciones Oracle, valida ambos flujos, documentos, permisos, idempotencia, rollback y bloqueo entre conexiones. Sus operaciones se revierten al terminar. Los tests generales omiten las suites reales salvo habilitación explícita. Las pruebas de navegador existentes usan puertos locales propios; no iniciarlas sobre el puerto del servicio publicado.

## Arquitectura

```text
backend/src/
  app/                                      composición HTTP
  infrastructure/demo/                      fixtures de presentación y doble de pruebas
  infrastructure/persistence/oracle/
    evolution/                              SQL 001/002/003 y ejecutores
    relational/                             casos, solicitudes y adaptación del aplicativo
  modules/core/                             autorización, catálogos, calendarios y documentos
  modules/investigacion/                     frontera del flujo investigativo
  modules/victimas/                          frontera del flujo pericial
  modules/assignment/strategies/             reparto separado por área
  modules/demo/                             casos de uso integrados actuales
frontend/src/                               portal, formularios y seguimiento
```

Casos, solicitudes e ítems utilizan el núcleo relacional existente; las entidades complementarias se relacionan con él. Cada reparto conserva candidatos, exclusiones, métricas y versión de política. Las versiones documentales anteriores y la auditoría se preservan. Los campos extensibles se almacenan por entidad en CLOB JSON. La reconstrucción del estado y el bloqueo global de escritura son límites técnicos a evaluar antes del piloto institucional.

## Otros empaquetados

PM2 local selecciona Oracle y obtiene las credenciales de la configuración privada. Docker también selecciona Oracle y exige configuración externa; no contiene credenciales ni debe conectarse a la base institucional desde un hosting público.

El Space público histórico `https://huggingface.co/spaces/shcampinof/reparto-misiones-dndp` no se actualizó en esta entrega y no representa la persistencia del servicio privado vigente. La publicación institucional usa Express para frontend y API; el workflow manual de GitHub Pages queda deshabilitado para este modelo. No se publicó una dirección nueva de Internet.

## Actualización en GitHub

Desde el checkout principal, comprobar que la rama actual sea `codex/oracle-linux-development` y revisar los cambios antes de confirmarlos:

```bash
cd /home/RMTDEV/reparto-misiones-dndp
git status --short --branch
git fetch origin
git add -A
git diff --cached --stat
git diff --cached --check
git diff --cached
git commit -m "feat: consolidar Oracle, SSO y mejoras de radicación"
git push -u origin codex/oracle-linux-development
git status --short --branch
```

`git add -A` incluye todos los cambios locales no ignorados. La configuración privada `.env`, los archivos locales de entorno del frontend, las dependencias, los datos y las compilaciones están excluidos por `.gitignore`. El push publica los commits pendientes y el nuevo commit en esa rama; la integración en `main` se realiza mediante una solicitud de cambios (pull request) en GitHub. Este procedimiento no ejecuta migraciones ni despliega el servicio. El trabajo separado en `codex/ux-radicacion` conserva su propia rama e historial.
