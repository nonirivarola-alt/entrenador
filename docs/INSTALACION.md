# Instalación, uso sin conexión y copias de seguridad

## 1. Qué se publica y qué no

- **El código de la app** (HTML, CSS y JavaScript) se publica en un hosting estático con HTTPS. Si el repositorio es público, cualquiera puede ver ese código.
- **Tus datos** (entrenamientos, medidas, fotos, síntomas, etc.) **nunca salen de tu teléfono**:
  - Se guardan en el almacenamiento local del navegador (IndexedDB) del dispositivo donde usás la app.
  - No hay servidor, cuentas, analítica ni publicidad.
  - La política de seguridad de la página (CSP `connect-src 'self'`) impide que la app envíe datos a otros dominios.
- Otra persona que abra tu URL ve la app **vacía**, con sus propios datos locales. No ve los tuyos.

## 2. Publicar gratis con GitHub Pages (HTTPS)

Se puede hacer todo desde el navegador, sin instalar nada. Necesitás tu cuenta de GitHub.

1. Entrá a GitHub → **New repository**.
   - Nombre, por ejemplo: `entrenador`.
   - Visibilidad **Public**. GitHub Pages es gratis en repositorios públicos; en privados requiere un plan pago.
   - Creá el repositorio.
2. En el repositorio: **Add file → Upload files**. Arrastrá **solo** estos elementos de la carpeta del proyecto:
   - `index.html`
   - `styles.css`
   - `manifest.webmanifest`
   - `sw.js`
   - las carpetas `src/` e `icons/`
   - si querés, también `docs/`, `tests/` y `README.md`

   **No subas** `.claude/` ni `tools/`: son herramientas de desarrollo y no hacen falta.
3. Hacé clic en **Commit changes**.
4. **Settings → Pages**:
   - En «Build and deployment», Source: **Deploy from a branch**.
   - Branch: `main` y carpeta `/ (root)`.
   - Hacé clic en **Save**.
5. Esperá 1-2 minutos. GitHub muestra la dirección, con la forma `https://TU-USUARIO.github.io/entrenador/`.
6. Abrila en la computadora para comprobar que carga. Si querés, abrí también `.../tests/index.html`: tiene que decir «67 de 67 pruebas superadas».

> **Publicada el 16/12/2026** en https://nonirivarola-alt.github.io/entrenador/ (repositorio público `nonirivarola-alt/entrenador`). Los pasos de arriba sirven para volver a publicarla o para subir actualizaciones.

### Alternativas también gratuitas

- **Cloudflare Pages** o **Netlify**: permiten arrastrar la carpeta, son estáticos y tienen HTTPS.
- En cualquiera de los dos casos, subí los mismos archivos.

## 3. Instalar en el iPhone

1. Abrí la URL en **Safari**. Tiene que ser Safari: en iOS, las otras apps solo pueden agregar a inicio en versiones recientes.
2. Tocá **Compartir** (cuadrado con flecha) → **Agregar a inicio** → **Agregar**.
3. Abrí la app **desde el ícono**. Se abre a pantalla completa, sin barra de Safari.
4. La primera vez completá el perfil. Tus respuestas ya vienen precargadas como sugerencia.
5. La app pide al sistema **almacenamiento persistente** automáticamente al abrirse. En **Más → Perfil y configuración** podés ver cuánto espacio usa.

## 4. Uso sin conexión

- La primera vez que abrís la app con conexión, el service worker guarda en el teléfono todos los archivos (unos 48).
- A partir de ahí funciona **sin internet**: entrenar, registrar, ver la rutina, el calendario y las estadísticas.
- Se verificó en el navegador: con el servidor apagado, la app recargó y navegó normalmente.
- Lo único que necesita conexión son los enlaces externos (búsquedas de videos en YouTube y referencias científicas).
- Si se cierra la app en medio de un entrenamiento, la sesión se recupera al volver a abrirla: series, pesos y temporizador. Esto se verificó recargando la página a mitad de una sesión.

### Actualizaciones

1. Cuando cambie el código, subí los archivos nuevos al repositorio.
2. Subí la versión en `sw.js` (`const VERSION = 'v1.0.1'`, etc.).
3. La próxima vez que abras la app con conexión se descarga la versión nueva. Cerrala y volvela a abrir para usarla.
4. Tus datos **no se tocan**: las migraciones de datos son automáticas y conservan el historial.

## 5. Copias de seguridad (importante)

El almacenamiento del navegador es confiable, pero **no es una copia de seguridad**. Si borrás la app del inicio, cambiás de teléfono o borrás los datos de Safari, se pierde.

Para exportar:

1. **Más → Perfil y configuración → Copia de seguridad → Exportar JSON**.
2. Elegí si incluir fotos (el archivo es más pesado).
3. Guardalo en **Archivos → iCloud Drive**, o mandátelo a vos mismo.

**Frecuencia sugerida**: una vez por semana y siempre antes de cambiar de teléfono. La pantalla de inicio te avisa si pasaron más de 14 días desde la última copia.

Para restaurar:

1. Abrí **Importar**.
2. Elegí el archivo.
3. Elegí **Combinar**, que agrega sin borrar, o **Reemplazar**, que deja exactamente la copia.

La app valida el archivo antes de importar.

También podés exportar **CSV** (series y actividades) para abrirlo en una planilla.

### Sobre el almacenamiento en iOS

- WebKit anunció en 2020 que las apps web agregadas a la pantalla de inicio quedan fuera del borrado automático de datos por inactividad que aplica Safari a los sitios web.
- Igualmente, iOS puede liberar espacio si el teléfono se queda sin almacenamiento. Por eso conviene pedir almacenamiento persistente y hacer copias.
- Los datos de la app en Safari y en el ícono de inicio son **independientes**. Usá siempre el ícono.

## 6. Usar en la computadora durante el desarrollo

Con PowerShell (Windows), desde la carpeta del proyecto:

```powershell
powershell -ExecutionPolicy Bypass -File tools/serve.ps1 -Port 8765
```

Después abrí `http://localhost:8765`.

- En `localhost` el service worker está desactivado para que veas los cambios al instante. Para probarlo, agregá `?sw=1`.
- Pruebas automáticas: `http://localhost:8765/tests/index.html`.

## 7. Sincronización entre dispositivos

No está implementada a propósito:

- Requiere un servidor con autenticación, lo que implica un servicio externo, y eso necesita tu autorización.
- Hoy la forma de pasar datos entre dispositivos es exportar en uno e importar en el otro.

Ver [AUDITORIA.md](AUDITORIA.md#mejoras-futuras).
