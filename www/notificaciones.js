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

    activos.forEach(p => {
      const base = idBase(p.id);
      const ingreso = new Date(p.ingreso).getTime();
      const vence = new Date(p.vence).getTime();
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

      for (let d = 1; d <= dias - 2; d++) {
        const restantes = dias - d;
        agregar(d, ingreso + d * 24 * HORA,
          'PK · ' + p.placa + ' lleva ' + d + (d === 1 ? ' día' : ' días'),
          restantes === 2
            ? 'Te quedan 2 días. Vence el ' + fechaCorta(vence) + '.'
            : 'Te quedan ' + restantes + ' días en el parqueadero.', false);
      }

      if (!p.alarmaConfirmada) {
        const inicioAlarma = ingreso + (dias - 1) * 24 * HORA;
        const repeticiones = Math.floor(horasRepetir * 60 / cadaMin);
        for (let i = 0; i <= Math.min(repeticiones, 80); i++) {
          agregar(10 + i, inicioAlarma + i * cadaMin * 60000,
            '⚠ Hoy vence el plazo de ' + p.placa,
            'Día ' + dias + ' de ' + dias + '. Vence el ' + fechaCorta(vence) + '. Multa: ' + multa + '. Toca para apagar.', true);
        }
      }

      agregar(99, vence, 'PK · Plazo vencido: ' + p.placa,
        'Superaste los ' + dias + ' días. Se genera una multa de ' + multa + '.', true);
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

  function fechaCorta(ms) {
    const f = new Date(ms);
    return f.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit' }) + ' a las ' +
      f.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  }

  window.PKNotificaciones = { iniciar, sincronizar, cancelarTodo, avisoInmediato, nativo };
})();
