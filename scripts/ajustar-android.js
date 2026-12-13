// Agrega al AndroidManifest los permisos para notificaciones y alarmas exactas.
const fs = require('fs');
const ruta = 'android/app/src/main/AndroidManifest.xml';
let xml = fs.readFileSync(ruta, 'utf8');
const permisos = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.USE_EXACT_ALARM',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.VIBRATE',
  'android.permission.WAKE_LOCK'
];
permisos.forEach(p => {
  if (!xml.includes(p)) xml = xml.replace('</manifest>', `    <uses-permission android:name="${p}" />\n</manifest>`);
});
fs.writeFileSync(ruta, xml);
console.log('Permisos agregados al AndroidManifest.xml');
