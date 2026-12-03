# SSO Entra ID y publicación en un solo puerto

Decisión D autorizada el 2-dic-2026: adoptar el modelo de Aurora para React/Vite
y Express. Afecta identidad y despliegue del núcleo común (RN-COM-000, C/B), sin
cambiar RACI, estados, reparto, términos ni permisos operativos de ambas áreas.

## Estado y faltantes

**Ambientes institucionales:** desarrollo local en `http://localhost:5174/`;
pruebas en `https://cliodev.defensoria.gov.co/`; producción con URL pendiente de
confirmación por TIC. El dominio cliodev no corresponde a producción.

Implementados: MSAL con PKCE, retorno antes de HashRouter, renovación del access
token, validación RSA/JWKS en Express y perfiles autorizados en Oracle. El modo
Entra no emite otro JWT propio ni permite accesos demo. Cargas y descargas también
obtienen el token vigente. Los permisos se reconsultan en cada petición.

Tenant y client ID del frontend ya estaban configurados y se copiaron al backend
sin imprimir sus valores. Faltan:

- `.env`: `ENTRA_API_CLIENT_ID`, el client ID del registro de **SIGIP API**.
- `frontend/.env.local`: `VITE_ENTRA_API_SCOPE=api://CLIENT_ID_API/access_as_user`.
- Confirmar scope/consentimiento, retornos, cuenta piloto, DNS y TLS con TIC.
- Aplicar 004 y vincular usuarios/perfiles institucionales con el administrador/DBA.

La configuración privada activa conserva `AUTH_PROVIDER=demo` hasta completar el
alta. No se aplicó DDL ni se reinició el servicio publicado. El proceso actual
conserva el puerto previamente cargado; 7860/5174 quedan preparados para la
siguiente activación coordinada con su proxy.

## Texto para solicitar a TIC

> Asunto: Configuración de SSO Microsoft Entra ID para SIGIP-DP
>
> Solicitamos conservar el registro SPA “Defensoria Sigip DNDP” en el tenant
> institucional y configurar lo siguiente:
>
> 1. Cuentas admitidas: del directorio institucional. Registrar como SPA los retornos
>    exactos `http://localhost:5174/` (desarrollo local) y
>    `https://cliodev.defensoria.gov.co/` (ambiente institucional de pruebas). Si el
>    puerto público HTTPS es distinto de 443, debe figurar en el retorno. No agregar
>    `#/portal`. Permitir también el retorno de cierre de sesión a esos destinos.
> 2. Crear un registro independiente **SIGIP API**, sin Redirect URI, y entregar su
>    Application (client) ID. Exponer `api://CLIENT_ID_API/access_as_user` como permiso
>    delegado habilitado, con consentimiento de administradores. Texto:
>    “Acceder a SIGIP en nombre del usuario”.
> 3. En el manifiesto de SIGIP API: `api.requestedAccessTokenVersion=2`.
> 4. En el registro SPA: API permissions → Add a permission → My APIs → SIGIP API →
>    Delegated permissions → access_as_user. Otorgar consentimiento administrativo
>    institucional y confirmar el URI completo concedido.
> 5. Autorizar las cuentas piloto en la aplicación empresarial según la política
>    institucional y confirmar acceso condicional/MFA. Entregar tenant y Object ID
>    **del usuario piloto**, para vincularlo a su perfil local aprobado en SIGIP.
> 6. Confirmar que las cuentas del Active Directory institucional están disponibles
>    en este tenant. Si se requiere ingreso automático con la sesión de Windows,
>    revisar el SSO del dominio/dispositivos. SIGIP utilizará OIDC, no bind LDAP.
> 7. Confirmar DNS y certificado de `cliodev.defensoria.gov.co` para pruebas, publicando frontend
>    y `/api` en el mismo dominio. Permitir salida HTTPS de la API a los metadatos y
>    claves de `login.microsoftonline.com` y acceso del navegador al login Microsoft.
>
> No solicitamos client secret ni permisos globales de lectura del directorio.
> Los roles, áreas y alcances operativos se administran en SIGIP.
> La URL institucional de producción se confirmará y registrará por separado;
> no debe asumirse que cliodev es producción.

Referencias: [MSAL React](https://learn.microsoft.com/en-us/entra/msal/javascript/react/getting-started),
[scope API](https://learn.microsoft.com/en-us/entra/identity-platform/scenario-protected-web-api-expose-scopes),
[validación](https://learn.microsoft.com/en-us/entra/identity-platform/access-tokens).

## Variables y archivos privados

| Variable                            | Archivo                        | Uso                                                                                 |
| ----------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------- |
| `VITE_ENTRA_TENANT_ID`              | frontend/.env.local            | Tenant institucional existente                                                      |
| `VITE_ENTRA_CLIENT_ID`              | frontend/.env.local            | Client ID de la SPA existente                                                       |
| `VITE_ENTRA_API_SCOPE`              | frontend/.env.local            | Falta: `api://CLIENT_ID_API/access_as_user`                                         |
| `VITE_ENTRA_REDIRECT_URI`           | frontend/.env.local            | `http://localhost:5174/`                                                            |
| `VITE_ENTRA_REDIRECT_URI`           | frontend/.env.production.local | `https://cliodev.defensoria.gov.co/`                                                |
| `VITE_API_BASE_URL`                 | frontend/.env.local            | `/api`, siempre relativa                                                            |
| `VITE_DEV_PORT`                     | frontend/.env.local            | `5174`, con `strictPort=true`                                                       |
| `VITE_DEV_API_TARGET`               | frontend/.env.local            | `http://localhost:7860`; sólo lo utiliza Vite                                       |
| `AUTH_PROVIDER`                     | .env activo                    | `entra` al completar el alta; `demo` conserva presentación explícita                |
| `ENTRA_TENANT_ID`                   | .env activo                    | Mismo tenant que React                                                              |
| `ENTRA_FRONTEND_CLIENT_ID`          | .env activo                    | Mismo client ID de React; se valida `azp`                                           |
| `ENTRA_API_CLIENT_ID`               | .env activo                    | Falta: client ID del registro API; audiencia v2                                     |
| `ENTRA_REQUIRED_SCOPE`              | .env activo                    | `access_as_user`, coincidencia exacta en `scp`                                      |
| `PORT`                              | .env activo                    | `7860`, puerto de Node                                                              |
| `HOST`                              | .env activo                    | Loopback detrás de proxy local; Docker impone `0.0.0.0`                             |
| `HOST_PORT`                         | .env / Compose                 | `7860`, puerto publicado del host Docker                                            |
| `PUBLIC_ORIGIN`                     | .env / Compose                 | `https://cliodev.defensoria.gov.co`, sin barra final; incluir puerto si corresponde |
| `HTTPS_KEY_PATH`, `HTTPS_CERT_PATH` | .env activo                    | Ambos o ninguno para TLS directo                                                    |
| `TRUST_PROXY`                       | .env activo                    | Vacío sin proxy; IP/CIDR reales separados por comas                                 |
| `CORS_ORIGINS`                      | .env activo                    | Orígenes adicionales exactos; el propio origen se admite                            |

Vite hereda IDs/scope de `.env.local` y sobreescribe el retorno con
`.env.production.local` al generar el compilado optimizado publicado en pruebas.
El nombre `production` es el modo técnico de Vite, no el ambiente institucional:
este archivo contiene actualmente el retorno de **pruebas cliodev**. También
`NODE_ENV=production` endurece la ejecución de Node sin convertir el ambiente en
producción institucional. La URL de producción real sigue pendiente. Los valores
`VITE_*` son públicos.
El backend lee `SIGIP_ENV_FILE` si está definido; en el arranque normal desde
backend, lee `.env` de la raíz. No se borraron credenciales Oracle existentes.
Secret ID/Value y Object ID **del registro de app** no se necesitan. `JWT_SECRET`
sólo pertenece al modo demo.

Comprobar sin mostrar valores ni secretos, desde la raíz:

```bash
node deploy/check-configuration.mjs
node deploy/check-configuration.mjs --production
```

`--production` comprueba la configuración del compilado optimizado, que actualmente
apunta al ambiente de pruebas cliodev.

## Identidades y perfiles Oracle

`004-identidad-entra.sql` crea `APP_IDENTIDAD_ENTRA`: PK `(TENANT_ID, OBJECT_ID)`,
FK al usuario existente y habilitación explícita. No cambia 001/002/003, crea
funcionarios ni asigna roles. DDL no se ejecuta al arrancar.

El administrador debe dar de alta previamente el usuario institucional y sus
perfiles aprobados en `APP_USUARIO`/`APP_PERFIL`, con `enabled: true` tanto en el
fragmento del usuario como en cada perfil, `grants`, área y vigencias aprobados.
No se admiten usuarios con ID `demo-*`, coincidencias por correo ni perfiles
elegidos arbitrariamente. Solicitantes/ejecutores deben tener sus relaciones
funcionales existentes; autenticarse no las crea. Un usuario con varios perfiles
autorizados puede cambiar de perfil; cada petición vuelve a comprobarlo.

Aplicación revisable por DBA, desde backend y con configuración privada:

```bash
npm run entra:identity -- definition
SIGIP_ENV_FILE=/ruta/privada/config.env npm run entra:identity -- migrate --schema ESQUEMA --hash HASH_MOSTRADO
SIGIP_ENV_FILE=/ruta/privada/config.env npm run entra:identity -- migrate --schema ESQUEMA --hash HASH_MOSTRADO --apply
SIGIP_ENV_FILE=/ruta/privada/config.env npm run entra:identity -- check
```

Sin `--apply` sólo verifica. Exige esquema/hash, verifica 003 y rechaza estados
parciales. Agregar al archivo privado `ENTRA_BIND_OBJECT_ID` (del usuario piloto)
y `ENTRA_BIND_USER_ID` (su ID aprobado en SIGIP), y ejecutar:

```bash
SIGIP_ENV_FILE=/ruta/privada/config.env npm run entra:identity -- bind
# Revocación en la siguiente petición, incluso con token vigente:
SIGIP_ENV_FILE=/ruta/privada/config.env npm run entra:identity -- disable
```

`/api/auth/me` registra el ingreso en la auditoría y entrega los permisos locales.
Un `401` indica sesión inválida; un `403`, usuario/perfil/scope no autorizado.

## Inicio en desarrollo y publicación en pruebas

Tras completar alta, 004 y perfiles: `AUTH_PROVIDER=entra`,
`ENABLE_DEMO_ACCOUNTS=false`, `ORACLE_SEED_DEMO=false`, `DEMO_MODE=false` en el
`.env` activo. Conservar credenciales y demás configuración.

```bash
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run dev
# Otra terminal:
npm --prefix frontend run dev
```

Abrir `http://localhost:5174/`. Si un puerto está ocupado, cambiar `PORT` y
`VITE_DEV_API_TARGET` juntos; cambiar `VITE_DEV_PORT`, retorno y registro Entra
juntos. Vite no selecciona silenciosamente otro puerto.

Al publicar el compilado, Express sirve `/` y rutas frontend con fallback a `index.html`, y
`/api/*` con 404 JSON cuando no existe la ruta. El navegador usa `/api` sin conocer
puertos internos. Para preparar sin sobrescribir el compilado de un proceso viejo:

```bash
npm --prefix frontend run build -- --outDir dist-next
```

Activar servidor y compilado juntos: `NODE_ENV=production`, `STATIC_DIR` con ruta
absoluta a `frontend/dist-next`, y `npm --prefix backend start`. Para despliegues
desde backend, `npm run build` en frontend genera la carpeta habitual `dist`.
No mezclar el compilado nuevo con una API anterior a este cambio.

Compose compila React, lo copia a `/app/public` y publica exactamente
`${HOST_PORT}:${PORT}`; Node escucha en `0.0.0.0`. Los IDs y retorno se pasan como
argumentos públicos de compilación desde `.env`; se impone Entra y se desactiva demo.

```bash
docker compose --env-file .env config --quiet
docker compose --env-file .env up --build -d
docker compose logs --tail 50 sigip
```

Completar `.env` y autorizar acceso Oracle desde el contenedor antes de arrancar.
Cambiar IDs/scope/retorno exige recompilar. `HOST_PORT` puede ser 7860 aunque la URL
pública use 443 si un proxy HTTPS reenvía a ese puerto Docker.

## HTTPS y proxy

TLS en proxy: dejar vacíos `HTTPS_KEY_PATH` y `HTTPS_CERT_PATH` en Node y configurar
`TRUST_PROXY` con la IP/CIDR del proxy que Node realmente ve. En Nginx local → Node
corresponde `127.0.0.1/32`; en Docker debe confirmarse la IP. No confiar en `true`,
número de saltos ni todas las redes. Restringir el puerto interno al proxy.

La plantilla Nginx preserva host/puerto y sobreescribe las cabeceras reenviadas.
Exportar las cuatro variables con los valores **del proxy** y renderizar sin
sustituir las variables propias de Nginx:

```bash
envsubst '${SIGIP_PUBLIC_HOST} ${HOST_PORT} ${HTTPS_CERT_PATH} ${HTTPS_KEY_PATH}' \
  < deploy/linux/nginx-entra.conf.template > /tmp/sigip-nginx.conf
```

TIC debe revisar/instalar y ejecutar `nginx -t` antes de recargar. Los certificados
del proxy no se configuran simultáneamente en el `.env` de Node.

TLS directo: configurar ambas rutas HTTPS, certificado confiable para el dominio,
`TRUST_PROXY=` y `PUBLIC_ORIGIN` con el puerto público exacto. En Docker, las rutas
del host deben ser legibles por UID 1000 y se montan en sólo lectura:

```bash
docker compose --env-file .env -f compose.yaml -f compose.tls.yaml up --build -d
```

Vite también admite las rutas HTTPS en `frontend/.env.local`. Si su proxy apunta
a una API HTTPS, confiar en la CA con `NODE_EXTRA_CA_CERTS`; no desactivar TLS.

## Verificación y límites

```bash
npm --prefix backend test
npm --prefix backend run lint
npm --prefix frontend run lint
npm --prefix frontend run test:http
npm --prefix frontend run test:sso
```

Las pruebas SSO usan claves/cuentas/autoridad sintéticas aisladas, nunca el tenant
real. Verifican PKCE S256, retorno, renovación, cierre y API relativa con Vite y con
Express sirviendo el compilado. La API prueba firma, tenant/emisor/audiencia/cliente,
tiempo, scope, revocación y separación de perfiles. También se verifica HTTPS con
certificado validado, y 404 JSON separado del fallback. Las carpetas de pruebas
compiladas están ignoradas y separadas de `dist`.

Docker no está instalado en este equipo: el arranque de la imagen requiere prueba
final en un host Docker. El SSO real y el retorno público requieren los registros,
permisos y TLS de TIC. La evolución 004 está preparada, no aplicada al Oracle activo.

Resultado local del 2-dic-2026: lint y formato de frontend/backend correctos;
157 pruebas backend aprobadas y cuatro pruebas Oracle real omitidas; nueve pruebas
HTTP y dos recorridos SSO simulados aprobados. La compilación de producción y el
YAML/mapeo de Compose se verificaron sin arrancar Docker. Se comprobó que el
servicio existente, su frontend y sus recursos seguían respondiendo 200.
