# PK · App del parqueadero

App de la Urbanización Frontera del Sur (Caldas, Antioquia) para registrar el ingreso y la salida
de los vehículos del parqueadero comunitario, con avisos diarios y alarma el día 5.

## Qué hay en esta carpeta

| Archivo o carpeta | Para qué sirve |
|---|---|
| `www/` | La app: pantallas (`index.html`), estilos, lógica (`app.js`) y notificaciones |
| `www/config.js` | Dirección (URL) del servidor y ajustes de la alarma |
| `resources/` | Ícono y pantalla de inicio con el logo |
| `.github/workflows/apk.yml` | Genera el APK automáticamente en GitHub |
| `scripts/ajustar-android.js` | Agrega los permisos de notificaciones y alarmas |
| `package.json`, `capacitor.config.json` | Configuración del proyecto |

## Cómo se genera el APK

Cada vez que se sube un cambio a la rama `main` de GitHub, el proceso "Generar APK de PK" crea el APK
y lo publica en **Releases** con el nombre `PK.apk`.

Para que las actualizaciones se instalen encima de la versión anterior (sin desinstalar), el
repositorio necesita dos secretos en *Settings → Secrets and variables → Actions*:

- `KEYSTORE_BASE64`
- `KEYSTORE_PASSWORD`

## Cambiar la URL del servidor

Si se crea una nueva implementación del Apps Script con otra URL, cámbiala en `www/config.js`
(`API_URL`) y sube el cambio. Si solo se actualiza la implementación existente
(Implementar → Gestionar implementaciones → Editar → Nueva versión), la URL no cambia.
