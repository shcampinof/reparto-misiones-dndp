# Corrección de pantalla en blanco por HTTP en cliodev

Fecha: 3-dic-2026. Corrección técnica D del acceso al ambiente de pruebas,
autorizada por el reporte del usuario. Alcance: publicación y pruebas del núcleo
común; no cambia reglas funcionales, permisos ni esquema Oracle.

## Causa comprobada

El HTML de `http://cliodev.defensoria.gov.co/` respondía 200, pero el JavaScript y
el CSS solicitados con `Origin: http://cliodev.defensoria.gov.co` recibían 403
`CORS_ORIGIN_DENIED`. El navegador no ejecutaba React y mostraba una página vacía.
La versión del backend que estaba en memoria era anterior a la corrección que
admite el propio origen del sitio, ya presente en el repositorio.

Se reprodujo con Chromium usando el nombre público y resolución explícita a
`172.31.76.190`: cuerpo vacío, errores 403 en ambos recursos. La versión nueva se
comprobó primero en un puerto temporal con el mismo host/origen, sin errores.

## Activación

Se reinició el servicio de usuario `sigip-dp` con el código existente de la revisión
`68dcb96`, tras verificarlo contra Oracle. Se mantiene `AUTH_PROVIDER=demo` y el
acceso de presentación: no se habilitó SSO real ni se aplicaron migraciones.

Para conservar compatibilidad con el Nginx instalado, que reenvía a 4000, el servicio
usa este override explícito de systemd:

```ini
# ~/.config/systemd/user/sigip-dp.service.d/http-proxy-port.conf
[Service]
Environment=PORT=4000
```

`.env` conserva `PORT=7860` como configuración preparada para desarrollo. Al migrar
el proxy a 7860 con TIC, retirar este override y coordinar el reinicio. No cambiar
únicamente el destino de Nginx o únicamente el puerto del servicio.

No se modificó Nginx ni se necesitó acceso root. La prueba temporal se detuvo al
confirmar el proceso publicado. El arranque mantiene Oracle como persistencia y
no restablece las cuentas/operaciones existentes.

## Pruebas

- Se reforzó `frontend/test/http/profiles.spec.js` para preservar el Host público,
  como hace Nginx, al reenviar las peticiones de Chromium al servidor de pruebas.
- `frontend/playwright.http.config.js` ya no incluye el origen del sitio como una
  excepción CORS: la prueba exige que funcione por ser el propio origen.
- Las nueve pruebas HTTP pasaron con el compilado aislado `dist-test`.
- Readiness del servicio publicado devolvió 200 con `oracle-transactional`.
- Se verificó la pantalla de acceso y entrada al portal de presentación desde el
  nombre cliodev y desde la IP, registrando errores HTTP/JavaScript del navegador.

El acceso HTTPS sigue pendiente: el servidor no escucha en 443 y falta la
configuración TLS con TIC. La resolución DNS debe confirmarse desde los equipos
cliente y la red institucional. Esta corrección de CORS no instala certificados
ni altera DNS. Tras la corrección, si el navegador conserva la página anterior,
recargar con Ctrl+F5.
