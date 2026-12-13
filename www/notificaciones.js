// Notificaciones y alarma en el celular (Capacitor Local Notifications).
// En el navegador (sin APK) estas funciones no hacen nada.
(function () {
  const Cap = window.Capacitor;
  const nativo = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const LN = nativo && Cap.Plugins ? Cap.Plugins.LocalNotifications : null;
  const HORA = 3600 * 1000;

  function idBase(idParqueo) {
    let h = 0;
    for (let i = 0; i < idParqueo.length; i++) h = (h * 31 + idParqueo.charCodeAt(i)) >>> 0;
    return (h % 20000000) * 100; // cada parqueo usa los ids base+1 ... base+99
  }

  async function iniciar(alTocar) {
    if (!LN) return;
    try {
      const permiso = await LN.checkPermissions();
      if (permiso.display !== 'granted') await LN.requestPermissions();
      await LN.createChannel({
        id: 'pk-avisos', name: 'Avisos del parqueadero',
        description: 'Ingreso, salida y recordatorios diarios', importance: 4, visibility: 1, vibration: true
      });
      await LN.createChannel({
        id: 'pk-alarma', name: 'Alarma del último día',
        description: 'Suena el día 5 hasta que toques YA SALÍ o apagues la alarma',
        importance: 5, visibility: 1, vibration: true, lights: true, lightColor: '#D4AF5A'
      });
      LN.addListener('localNotificationActionPerformed', (evento) => {
        const extra = (evento && evento.notification && evento.notification.extra) || {};
        if (alTocar) alTocar(extra);
      });
    } catch (e) {
      console.warn('Notificaciones no disponibles', e);
    }
  }

  async function cancelarTodo() {
    if (!LN) return;
    try {
      const pendientes = await LN.getPending();
      if (pendientes.notifications && pendientes.notifications.length) {
        await LN.cancel({ notifications: pendientes.notifications.map(n => ({ id: n.id })) });
      }
    } catch (e) {
      console.warn(e);
    }
  }

  // Programa todos los avisos de los vehículos que están en el parqueadero.
  // Se llama cada vez que la app carga la información, así siempre queda al día.
  async function sincronizar(activos, reglas) {
    if (!LN) return;
    await cancelarTodo();
    const ahora = Date.now();
    const dias = (reglas && reglas.diasMaximos) || window.PK_CONFIG.DIAS_MAXIMOS;
    const cadaMin = (reglas && reglas.minutosRepeticionAlarma) || window.PK_CONFIG.MINUTOS_REPETICION_ALARMA;
    const horasRepetir = window.PK_CONFIG.HORAS_REPETICION_ALARMA;
    const multa = (reglas && reglas.textoMulta) || 'un (1) canon de administración';
    const lista = [];

    const horaAviso = (reglas && reglas.horaAviso !== undefined) ? reglas.horaAviso : window.PK_CONFIG.HORA_AVISO;

    activos.forEach(p => {
      const base = idBase(p.id);
      const vence = new Date(p.vence).getTime();
      // Día calendario: el día del ingreso es el día 1
      const ing = new Date(p.ingreso);
      const inicio = new Date(ing.getFullYear(), ing.getMonth(), ing.getDate());
      const aLasDelDia = (dia, h, min) => new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + dia - 1, h, min || 0).getTime();
      const extra = { idParqueo: p.id };
      const agregar = (k, cuando, titulo, cuerpo, alarma) => {
        if (cuando <= ahora) return;
        lista.push({
          id: base + k, title: titulo, body: cuerpo, extra: extra,
          channelId: alarma ? 'pk-alarma' : 'pk-avisos',
          ongoing: !!alarma, autoCancel: !alarma,
          iconColor: '#D4AF5A',
          schedule: { at: new Date(cuando), allowWhileIdle: true }
        });
      };

      for (let d = 2; d <= dias - 1; d++) {
        agregar(d, aLasDelDia(d, horaAviso),
          d === dias - 1 ? 'PK · Mañana es el último día de ' + p.placa : 'PK · Día ' + d + ' de ' + dias + ': ' + p.placa,
          d === dias - 1
            ? 'Vence mañana (' + horaCorta(vence) + '). Planea sacar el vehículo.'
            : 'Hoy es el día ' + d + ' de ' + dias + '. Después de hoy te quedan ' + (dias - d) + ' días.', false);
      }

      if (!p.alarmaConfirmada && dias >= 2) {
        const inicioAlarma = aLasDelDia(dias, horaAviso);
        const repeticiones = Math.floor(horasRepetir * 60 / cadaMin);
        for (let i = 0; i <= Math.min(repeticiones, 80); i++) {
          const cuando = inicioAlarma + i * cadaMin * 60000;
          if (cuando >= vence) break;
          agregar(10 + i, cuando,
            '⚠ Hoy es el último día de ' + p.placa,
            'Día ' + dias + ' de ' + dias + '. Vence hoy (' + horaCorta(vence) + '). Multa: ' + multa + '. Toca para apagar.', true);
        }
      }

      agregar(99, vence, 'PK · Plazo vencido: ' + p.placa,
        'Se superaron los ' + dias + ' días. Se genera una multa de ' + multa + '.', false);
    });

    if (lista.length) {
      try {
        await LN.schedule({ notifications: lista });
      } catch (e) {
        console.warn('No se pudieron programar los avisos', e);
      }
    }
  }

  async function avisoInmediato(titulo, cuerpo) {
    if (!LN) return;
    try {
      await LN.schedule({ notifications: [{
        id: Math.floor(Math.random() * 1000000) + 1, title: titulo, body: cuerpo, channelId: 'pk-avisos',
        iconColor: '#D4AF5A', schedule: { at: new Date(Date.now() + 1000) }
      }] });
    } catch (e) {
      console.warn(e);
    }
  }

  function horaCorta(ms) {
    return new Date(ms).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  }

  function fechaCorta(ms) {
    const f = new Date(ms);
    return f.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit' }) + ' a las ' +
      f.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  }

  window.PKNotificaciones = { iniciar, sincronizar, cancelarTodo, avisoInmediato, nativo };
})();
