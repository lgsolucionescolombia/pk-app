// PK - App del parqueadero de la Urbanización Frontera del Sur
(function () {
  const C = window.PK_CONFIG;
  const N = window.PKNotificaciones;
  const $app = document.getElementById('app');
  const $cargando = document.getElementById('cargando');
  const HORA = 3600 * 1000;

  const estado = {
    token: leer('pk_token'),
    correoPendiente: leer('pk_correo_pendiente'),
    info: null,
    vehiculoSel: leer('pk_vehiculo_sel'),
    pantalla: null,
    regTipos: ['Carro'],
    alarmaVista: {},
    recuperarPaso: 1,
    verClave: false
  };

  /* ---------------- Utilidades ---------------- */

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) {
    try { if (v === null || v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ }
  }
  function esc(t) {
    return String(t === undefined || t === null ? '' : t)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function cargando(si) { $cargando.classList.toggle('oculto', !si); }
  function dos(n) { return String(n).padStart(2, '0'); }
  function duracion(ms) {
    const min = Math.max(0, Math.floor(ms / 60000));
    const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
    return (d ? d + ' d ' : '') + dos(h) + ' h ' + dos(m) + ' m';
  }
  function fecha(iso) { return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function hora(iso) { return new Date(iso).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }); }
  function diaCorto(ms) { return new Date(ms).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' }).replace('.', ''); }
  function fechaCorta(iso) { return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit' }) + ' · ' + hora(iso); }
  function valor(id) { const el = document.getElementById(id); return el ? el.value.trim() : ''; }
  function mostrarMensaje(texto, tipo) {
    const el = document.getElementById('mensaje');
    if (!el) { if (tipo === 'error') alert(texto); return; }
    el.className = 'mensaje ' + (tipo || 'error');
    el.textContent = texto;
    el.classList.remove('oculto');
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  // Días calendario: el día del ingreso cuenta como día 1, sin importar la hora
  function inicioDia(f) { const d = new Date(f); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function diaDeParqueo(ingreso, hasta) {
    return Math.round((inicioDia(hasta || Date.now()) - inicioDia(ingreso)) / 86400000) + 1;
  }
  function horaAviso() { const r = estado.info && estado.info.reglas; return (r && r.horaAviso !== undefined) ? r.horaAviso : C.HORA_AVISO; }
  function diasMax() { return (estado.info && estado.info.reglas && estado.info.reglas.diasMaximos) || C.DIAS_MAXIMOS; }
  function textoMulta() {
    const r = estado.info && estado.info.reglas;
    let t = (r && r.textoMulta) || 'Un (1) canon de administración';
    t = t.charAt(0).toLowerCase() + t.slice(1);
    if (r && r.valorMulta) t += ' ($' + Number(r.valorMulta).toLocaleString('es-CO') + ')';
    return t;
  }

  const ICONOS = {
    campana: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#D4AF5A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    entrar: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#D4AF5A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>',
    salir: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    alerta: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8A4B08" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    casa: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
    reloj: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    persona: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    ojo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5B6661" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    atras: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1B2421" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>',
    reloj_alarma: '<svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/></svg>'
  };

  /* ---------------- Servidor ---------------- */

  async function api(accion, datos, silencioso) {
    if (!silencioso) cargando(true);
    try {
      const resp = await fetch(C.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ accion: accion }, datos || {}))
      });
      const json = await resp.json();
      if (!json.ok) {
        if (json.error === 'SESION_INVALIDA') {
          cerrarSesion(true);
          throw new Error('Tu sesión terminó. Inicia sesión de nuevo.');
        }
        throw new Error(json.error || 'Ocurrió un error.');
      }
      return json;
    } catch (e) {
      if (e instanceof TypeError) throw new Error('Sin conexión. Revisa tu internet e intenta de nuevo.');
      throw e;
    } finally {
      if (!silencioso) cargando(false);
    }
  }

  async function cargarInfo(silencioso) {
    const info = await api('miInformacion', { token: estado.token }, silencioso);
    estado.info = info;
    const ids = info.vehiculos.map(v => v.id);
    if (!ids.includes(estado.vehiculoSel)) {
      const adentro = info.vehiculos.find(v => v.enParqueadero);
      estado.vehiculoSel = (adentro || info.vehiculos[0] || {}).id || null;
      guardar('pk_vehiculo_sel', estado.vehiculoSel);
    }
    N.sincronizar(info.activos, info.reglas);
    return info;
  }

  function iniciarSesionCon(token) {
    estado.token = token;
    guardar('pk_token', token);
    estado.correoPendiente = null;
    guardar('pk_correo_pendiente', null);
    abrirInicio();
  }

  function cerrarSesion(porVencimiento) {
    estado.token = null;
    estado.info = null;
    guardar('pk_token', null);
    guardar('pk_vehiculo_sel', null);
    N.cancelarTodo();
    ir('login');
    if (porVencimiento) setTimeout(() => mostrarMensaje('Tu sesión terminó. Inicia sesión de nuevo.'), 50);
  }

  async function abrirInicio() {
    try {
      await cargarInfo();
      const alarma = parqueoEnAlarma();
      ir(alarma ? 'alarma' : 'inicio');
    } catch (e) {
      if (estado.token) { ir('inicio'); mostrarMensaje(e.message); }
    }
  }

  // Parqueo que está en el último día (o vencido) y aún no apagó la alarma
  function parqueoEnAlarma() {
    if (!estado.info) return null;
    const ahora = new Date();
    return estado.info.activos.find(p => {
      if (p.alarmaConfirmada) return false;
      if (ahora.getTime() >= new Date(p.vence).getTime()) return true;
      return diaDeParqueo(p.ingreso, ahora) >= diasMax() && ahora.getHours() >= horaAviso();
    }) || null;
  }

  /* ---------------- Navegación ---------------- */

  const PANTALLAS = {};
  function ir(nombre) {
    estado.pantalla = nombre;
    document.body.classList.toggle('alarma', nombre === 'alarma');
    $app.innerHTML = PANTALLAS[nombre].html();
    if (PANTALLAS[nombre].eventos) PANTALLAS[nombre].eventos();
    window.scrollTo(0, 0);
  }
  function on(id, evento, fn) { const el = document.getElementById(id); if (el) el.addEventListener(evento, fn); }

  /* ---------------- Iniciar sesión ---------------- */

  PANTALLAS.login = {
    html: () => `
      <main class="pantalla">
        <div class="marca">
          <img src="img/logo.jpg" alt="Logo de PK">
          <span class="nombre titulo">PK</span>
          <span class="sub">Parqueadero · ${esc(C.CONJUNTO)}</span>
        </div>
        <form id="form" class="campos" novalidate>
          <h1>Inicia sesión</h1>
          <div id="mensaje" class="mensaje oculto" role="alert"></div>
          <label class="campo">Correo o cédula
            <input id="usuario" type="text" autocomplete="username" autocapitalize="off" placeholder="nombre@correo.com">
          </label>
          <label class="campo">Contraseña
            <span class="clave">
              <input id="clave" type="${estado.verClave ? 'text' : 'password'}" autocomplete="current-password" placeholder="Tu contraseña">
              <button type="button" id="verClave" aria-label="Mostrar u ocultar contraseña">${ICONOS.ojo}</button>
            </span>
          </label>
          <div style="display:flex;justify-content:flex-end">
            <a href="#" id="olvide" style="font-size:13px;padding:10px 0">¿Olvidaste tu contraseña?</a>
          </div>
          <button class="btn btn-principal" type="submit">Ingresar</button>
        </form>
        <div class="espaciador"></div>
        <div class="campos" style="align-items:center">
          <span class="sub" style="font-size:14px">¿Todavía no tienes cuenta?</span>
          <button class="btn btn-borde" id="irRegistro" style="height:52px;font-size:16px">Crear cuenta</button>
        </div>
      </main>`,
    eventos: () => {
      on('verClave', 'click', () => {
        const el = document.getElementById('clave');
        el.type = el.type === 'password' ? 'text' : 'password';
      });
      on('olvide', 'click', (e) => { e.preventDefault(); estado.recuperarPaso = 1; ir('recuperar'); });
      on('irRegistro', 'click', () => { estado.regTipos = ['Carro']; ir('registro'); });
      on('form', 'submit', async (e) => {
        e.preventDefault();
        const usuario = valor('usuario'), clave = document.getElementById('clave').value;
        if (!usuario || !clave) return mostrarMensaje('Escribe tu correo (o cédula) y tu contraseña.');
        try {
          const r = await api('iniciarSesion', { usuario: usuario, clave: clave });
          if (r.necesitaVerificar) {
            estado.correoPendiente = r.correo;
            guardar('pk_correo_pendiente', r.correo);
            ir('verificacion');
            mostrarMensaje('Debes verificar tu correo. Si no tienes el código, toca "Reenviar código".', 'ok');
            return;
          }
          iniciarSesionCon(r.token);
        } catch (err) { mostrarMensaje(err.message); }
      });
    }
  };

  /* ---------------- Registro ---------------- */

  function htmlVehiculoRegistro(tipo, i) {
    return `
      <div class="caja" data-veh="${i}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <b style="font-size:13px">Vehículo ${i + 1}</b>
          ${i > 0 ? `<button type="button" class="btn-texto" data-quitar="${i}" style="border:none;width:auto">Quitar</button>` : ''}
        </div>
        <div class="segmento">
          <button type="button" class="${tipo === 'Carro' ? 'activo' : ''}" data-tipo="Carro" data-i="${i}">Carro</button>
          <button type="button" class="${tipo === 'Moto' ? 'activo' : ''}" data-tipo="Moto" data-i="${i}">Moto</button>
        </div>
        <label class="campo">Placa
          <input id="placa${i}" type="text" maxlength="7" autocapitalize="characters" placeholder="ABC123" style="text-transform:uppercase">
        </label>
      </div>`;
  }

  PANTALLAS.registro = {
    html: () => `
      <main class="pantalla">
        <button class="icono-btn" id="volver" aria-label="Volver" style="background:#fff;border-color:var(--borde)">${ICONOS.atras}</button>
        <div style="display:flex;flex-direction:column;gap:4px">
          <span class="sub">${esc(C.CONJUNTO)}</span>
          <h1 style="font-size:26px">Crea tu cuenta</h1>
          <span class="sub">Registra tus datos y tus vehículos para usar el parqueadero.</span>
        </div>
        <form id="form" class="campos" novalidate>
          <label class="campo">Nombre completo<input id="nombre" type="text" autocomplete="name" placeholder="Nombre y apellidos"></label>
          <label class="campo">Cédula<input id="cedula" type="text" inputmode="numeric" placeholder="Número de documento"></label>
          <label class="campo">Correo electrónico<input id="correo" type="email" autocomplete="email" autocapitalize="off" placeholder="nombre@correo.com"></label>
          <label class="campo">Teléfono<input id="telefono" type="tel" autocomplete="tel" placeholder="300 000 0000"></label>
          <div class="fila2">
            <label class="campo">Torre<input id="torre" type="text" placeholder="Ej. 3"></label>
            <label class="campo">Apartamento<input id="apartamento" type="text" placeholder="Ej. 502"></label>
          </div>
          <div id="vehiculosReg" class="campos">${estado.regTipos.map(htmlVehiculoRegistro).join('')}</div>
          <button type="button" class="btn-punteado" id="otroVehiculo">+ Agregar otro vehículo</button>
          <label class="campo">Contraseña
            <span class="clave">
              <input id="clave" type="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres">
              <button type="button" id="verClave" aria-label="Mostrar u ocultar contraseña">${ICONOS.ojo}</button>
            </span>
          </label>
          <label class="check"><input id="acepta" type="checkbox">
            Autorizo el tratamiento de mis datos personales según la Ley 1581 de 2012, solo para el control del parqueadero del conjunto.</label>
          <div id="mensaje" class="mensaje oculto" role="alert"></div>
          <button class="btn btn-principal" type="submit">Crear cuenta</button>
        </form>
        <span class="sub" style="text-align:center;font-size:13px">¿Ya tienes cuenta? <a href="#" id="irLogin">Inicia sesión</a></span>
      </main>`,
    eventos: () => {
      on('volver', 'click', () => ir('login'));
      on('irLogin', 'click', (e) => { e.preventDefault(); ir('login'); });
      on('verClave', 'click', () => {
        const el = document.getElementById('clave');
        el.type = el.type === 'password' ? 'text' : 'password';
      });
      const placasActuales = () => estado.regTipos.map((_, i) => valor('placa' + i));
      const redibujarVehiculos = (placas) => {
        document.getElementById('vehiculosReg').innerHTML = estado.regTipos.map(htmlVehiculoRegistro).join('');
        placas.forEach((p, i) => { const el = document.getElementById('placa' + i); if (el) el.value = p; });
      };
      on('vehiculosReg', 'click', (e) => {
        const t = e.target.closest('button');
        if (!t) return;
        const placas = placasActuales();
        if (t.dataset.tipo) estado.regTipos[Number(t.dataset.i)] = t.dataset.tipo;
        if (t.dataset.quitar) { estado.regTipos.splice(Number(t.dataset.quitar), 1); placas.splice(Number(t.dataset.quitar), 1); }
        redibujarVehiculos(placas);
      });
      on('otroVehiculo', 'click', () => {
        const placas = placasActuales();
        if (estado.regTipos.length >= 4) return mostrarMensaje('Puedes registrar hasta 4 vehículos. Luego puedes agregar más desde Mis datos.');
        estado.regTipos.push('Carro');
        redibujarVehiculos(placas);
      });
      on('form', 'submit', async (e) => {
        e.preventDefault();
        const datos = {
          nombre: valor('nombre'), cedula: valor('cedula'), correo: valor('correo').toLowerCase(),
          telefono: valor('telefono'), torre: valor('torre'), apartamento: valor('apartamento'),
          clave: document.getElementById('clave').value,
          aceptaDatos: document.getElementById('acepta').checked,
          vehiculos: estado.regTipos.map((tipo, i) => ({ tipo: tipo, placa: valor('placa' + i).toUpperCase().replace(/[^A-Z0-9]/g, '') }))
        };
        const faltan = ['nombre', 'cedula', 'correo', 'telefono', 'torre', 'apartamento'].filter(k => !datos[k]);
        if (faltan.length) return mostrarMensaje('Completa todos los campos.');
        if (datos.vehiculos.some(v => !v.placa)) return mostrarMensaje('Escribe la placa de cada vehículo.');
        if (datos.clave.length < 8) return mostrarMensaje('La contraseña debe tener mínimo 8 caracteres.');
        if (!datos.aceptaDatos) return mostrarMensaje('Debes autorizar el tratamiento de datos personales.');
        try {
          await api('registrar', datos);
          estado.correoPendiente = datos.correo;
          guardar('pk_correo_pendiente', datos.correo);
          ir('verificacion');
        } catch (err) { mostrarMensaje(err.message); }
      });
    }
  };

  /* ---------------- Verificar correo ---------------- */

  PANTALLAS.verificacion = {
    html: () => `
      <main class="pantalla">
        <button class="icono-btn" id="volver" aria-label="Volver" style="background:#fff;border-color:var(--borde)">${ICONOS.atras}</button>
        <div class="centro" style="display:flex;flex-direction:column;align-items:center;gap:14px;padding-top:12px">
          <div style="width:88px;height:88px;border-radius:44px;background:var(--dorado-claro);display:flex;align-items:center;justify-content:center">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#141414" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>
          </div>
          <h1 style="font-size:26px">Verifica tu correo</h1>
          <span class="sub" style="font-size:15px;line-height:1.5">Enviamos un código de 6 dígitos a<br><b style="color:var(--tinta)">${esc(estado.correoPendiente)}</b></span>
        </div>
        <form id="form" class="campos" novalidate>
          <label class="campo" style="text-align:center">Código
            <input id="codigo" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••"
              style="height:60px;text-align:center;font-size:28px;font-weight:700;letter-spacing:12px">
          </label>
          <div id="mensaje" class="mensaje oculto" role="alert"></div>
          <button class="btn btn-principal" type="submit">Verificar y entrar</button>
        </form>
        <div class="espaciador"></div>
        <button class="btn btn-texto" id="reenviar">¿No te llegó? Reenviar código</button>
        <span class="sub" style="text-align:center">Revisa también la carpeta de spam.</span>
      </main>`,
    eventos: () => {
      on('volver', 'click', () => ir('login'));
      on('reenviar', 'click', async () => {
        try {
          await api('reenviarCodigo', { correo: estado.correoPendiente });
          mostrarMensaje('Te enviamos un código nuevo.', 'ok');
        } catch (err) { mostrarMensaje(err.message); }
      });
      on('form', 'submit', async (e) => {
        e.preventDefault();
        const codigo = valor('codigo').replace(/\D/g, '');
        if (codigo.length !== 6) return mostrarMensaje('El código tiene 6 dígitos.');
        try {
          const r = await api('verificarCorreo', { correo: estado.correoPendiente, codigo: codigo });
          iniciarSesionCon(r.token);
        } catch (err) { mostrarMensaje(err.message); }
      });
    }
  };

  /* ---------------- Recuperar contraseña ---------------- */

  PANTALLAS.recuperar = {
    html: () => `
      <main class="pantalla">
        <button class="icono-btn" id="volver" aria-label="Volver" style="background:#fff;border-color:var(--borde)">${ICONOS.atras}</button>
        <h1 style="font-size:26px">Recuperar contraseña</h1>
        <form id="form" class="campos" novalidate>
          ${estado.recuperarPaso === 1 ? `
            <span class="sub" style="font-size:14px">Escribe el correo con el que te registraste. Te enviaremos un código.</span>
            <label class="campo">Correo electrónico<input id="correo" type="email" autocapitalize="off" placeholder="nombre@correo.com" value="${esc(estado.correoPendiente || '')}"></label>
            <div id="mensaje" class="mensaje oculto" role="alert"></div>
            <button class="btn btn-principal" type="submit">Enviar código</button>
          ` : `
            <span class="sub" style="font-size:14px">Escribe el código que llegó a <b>${esc(estado.correoPendiente)}</b> y tu nueva contraseña.</span>
            <label class="campo">Código<input id="codigo" type="text" inputmode="numeric" maxlength="6" placeholder="6 dígitos"></label>
            <label class="campo">Nueva contraseña<input id="clave" type="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres"></label>
            <div id="mensaje" class="mensaje oculto" role="alert"></div>
            <button class="btn btn-principal" type="submit">Cambiar contraseña</button>
          `}
        </form>
      </main>`,
    eventos: () => {
      on('volver', 'click', () => ir('login'));
      on('form', 'submit', async (e) => {
        e.preventDefault();
        try {
          if (estado.recuperarPaso === 1) {
            const correo = valor('correo').toLowerCase();
            if (!correo) return mostrarMensaje('Escribe tu correo.');
            await api('recuperarClave', { correo: correo });
            estado.correoPendiente = correo;
            estado.recuperarPaso = 2;
            ir('recuperar');
            mostrarMensaje('Si el correo está registrado, te llegará un código en unos segundos.', 'ok');
          } else {
            const codigo = valor('codigo').replace(/\D/g, ''), clave = document.getElementById('clave').value;
            if (codigo.length !== 6) return mostrarMensaje('El código tiene 6 dígitos.');
            if (clave.length < 8) return mostrarMensaje('La contraseña debe tener mínimo 8 caracteres.');
            const r = await api('cambiarClave', { correo: estado.correoPendiente, codigo: codigo, claveNueva: clave });
            iniciarSesionCon(r.token);
          }
        } catch (err) { mostrarMensaje(err.message); }
      });
    }
  };

  /* ---------------- Inicio ---------------- */

  function htmlNavegacion(activa) {
    const b = (id, icono, texto) => `<button id="nav-${id}" class="${activa === id ? 'activo' : ''}">${icono}${texto}</button>`;
    return `<nav class="navegacion">${b('inicio', ICONOS.casa, 'Inicio')}${b('historial', ICONOS.reloj, 'Historial')}${b('datos', ICONOS.persona, 'Mis datos')}</nav>`;
  }
  function eventosNavegacion() {
    on('nav-inicio', 'click', () => ir('inicio'));
    on('nav-historial', 'click', () => { estado.filtroHistorial = 'todos'; ir('historial'); });
    on('nav-datos', 'click', () => ir('datos'));
  }

  function htmlTarjetaParqueo(p) {
    const dias = diasMax();
    const ms = Date.now() - new Date(p.ingreso).getTime();
    const diaActual = diaDeParqueo(p.ingreso);
    const vencido = Date.now() >= new Date(p.vence).getTime() || p.estado === 'Vencido';
    const ultimo = !vencido && diaActual >= dias;
    const bloques = Array.from({ length: dias }, (_, i) => {
      const n = i + 1;
      const clase = vencido ? 'rojo' : (n < diaActual ? 'lleno' : (n === diaActual ? 'hoy' : ''));
      return '<div class="dia-bloque ' + clase + '"><b>' + n + '</b><small>' + diaCorto(inicioDia(p.ingreso) + i * 86400000) + '</small></div>';
    }).join('');
    return `
      <div class="tarjeta">
        <div class="estado">
          <span class="pildora ${vencido || ultimo ? 'rojo' : ''}">${vencido ? 'PLAZO VENCIDO' : (ultimo ? 'HOY ES EL ÚLTIMO DÍA' : 'EN EL PARQUEADERO')}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:2px">
          <span class="contador">${vencido ? 'Vencido' : 'Día ' + diaActual + ' <span class="de">de ' + dias + '</span>'}</span>
          <span class="sub">Tiempo parqueado: <b id="contador" style="color:var(--tinta)">${duracion(ms)}</b></span>
        </div>
        <div class="dias-bloques">${bloques}</div>
        <div class="fechas">
          <div class="fecha"><small class="sub">Ingreso (día 1)</small><b>${fecha(p.ingreso)}</b><span>${hora(p.ingreso)}</span></div>
          <div class="fecha vence"><small>Vence (fin del día ${dias})</small><b>${fecha(p.vence)}</b><span>${hora(p.vence)}</span></div>
        </div>
        ${vencido ? `<div class="mensaje error">Se superó el plazo. Se genera una multa de ${esc(textoMulta())}.</div>` : ''}
        <button class="btn btn-borde" id="btnSalir">${ICONOS.salir} YA SALÍ</button>
      </div>`;
  }

  PANTALLAS.inicio = {
    html: () => {
      const info = estado.info;
      if (!info) {
        return `<main class="pantalla centro"><div class="espaciador"></div>
          <div id="mensaje" class="mensaje oculto" role="alert"></div>
          <button class="btn btn-principal" id="reintentar">Reintentar</button>
          <button class="btn btn-texto" id="salirCuenta">Cerrar sesión</button><div class="espaciador"></div></main>`;
      }
      const nombre = (info.usuario.nombre || '').split(' ')[0];
      const v = info.vehiculos.find(x => x.id === estado.vehiculoSel);
      const p = v ? info.activos.find(a => a.idVehiculo === v.id) : null;
      return `
        <header class="encabezado">
          <img src="img/logo.jpg" alt="">
          <div class="info"><span class="conjunto">${esc(C.CONJUNTO)}</span><span class="hola">Hola, ${esc(nombre)}</span></div>
          <button class="icono-btn" id="refrescar" aria-label="Actualizar">${ICONOS.campana}</button>
        </header>
        <div class="contenido">
          <div id="mensaje" class="mensaje oculto" role="alert"></div>
          <span class="etiqueta">Tus vehículos</span>
          ${info.vehiculos.length ? `<div class="vehiculos">${info.vehiculos.map(x => `
            <button class="vehiculo ${x.id === estado.vehiculoSel ? 'activo' : ''}" data-id="${esc(x.id)}">
              <span class="tipo">${esc(x.tipo.toUpperCase())}</span>
              <span class="placa">${esc(x.placa)}</span>
              <span class="punto">${x.enParqueadero ? '● Adentro' : 'Afuera'}</span>
            </button>`).join('')}</div>` : `<div class="caja"><span class="sub">No tienes vehículos registrados.</span><button class="btn-punteado" id="irDatos">+ Agregar vehículo</button></div>`}
          ${v ? (p ? htmlTarjetaParqueo(p) : `
            <div class="tarjeta" style="align-items:center;text-align:center;padding:28px 20px;gap:18px">
              <span class="sub" style="font-size:15px">${esc(v.placa)} no está registrado en el parqueadero</span>
              <button class="ingrese" id="btnIngresar">${ICONOS.entrar}<span>INGRESÉ</span></button>
              <span class="sub">Toca el botón apenas parquees. Se guarda la fecha, la hora y la placa.</span>
            </div>`) : ''}
          <div class="caja aviso">${ICONOS.alerta}<span>Máximo <b>${diasMax()} días</b>. El día de ingreso cuenta como día 1 y el plazo vence a las 11:59 p. m. del día ${diasMax()}. Si se supera, la multa es de <b>${esc(textoMulta())}</b>.</span></div>
        </div>
        ${htmlNavegacion('inicio')}`;
    },
    eventos: () => {
      eventosNavegacion();
      on('reintentar', 'click', abrirInicio);
      on('salirCuenta', 'click', () => cerrarSesion());
      on('irDatos', 'click', () => ir('datos'));
      on('refrescar', 'click', async () => {
        try { await cargarInfo(); ir(parqueoEnAlarma() ? 'alarma' : 'inicio'); } catch (err) { mostrarMensaje(err.message); }
      });
      document.querySelectorAll('.vehiculo').forEach(b => b.addEventListener('click', () => {
        estado.vehiculoSel = b.dataset.id;
        guardar('pk_vehiculo_sel', estado.vehiculoSel);
        ir('inicio');
      }));
      on('btnIngresar', 'click', async () => {
        const v = estado.info.vehiculos.find(x => x.id === estado.vehiculoSel);
        try {
          const r = await api('ingresar', { token: estado.token, idVehiculo: v.id });
          await cargarInfo();
          ir(parqueoEnAlarma() ? 'alarma' : 'inicio');
          N.avisoInmediato('Ingreso registrado: ' + v.placa, 'Vence el ' + fechaCorta(r.parqueo.vence) + '. Te avisaremos cada día.');
        } catch (err) { mostrarMensaje(err.message); }
      });
      on('btnSalir', 'click', () => marcarSalida());
    }
  };

  async function marcarSalida(idParqueo) {
    const info = estado.info;
    const p = idParqueo
      ? info.activos.find(a => a.id === idParqueo)
      : info.activos.find(a => a.idVehiculo === estado.vehiculoSel);
    if (!p) return;
    if (!confirm('¿Confirmas que ' + p.placa + ' ya salió del parqueadero?')) return;
    try {
      const r = await api('salir', { token: estado.token, idParqueo: p.id });
      await cargarInfo();
      ir(parqueoEnAlarma() ? 'alarma' : 'inicio');
      mostrarMensaje('Salida registrada. Tiempo total: ' + duracion(r.horas * HORA) + '.', 'ok');
    } catch (err) { mostrarMensaje(err.message); }
  }

  /* ---------------- Alarma ---------------- */

  PANTALLAS.alarma = {
    html: () => {
      const p = parqueoEnAlarma();
      if (!p) return PANTALLAS.inicio.html();
      const ms = Date.now() - new Date(p.ingreso).getTime();
      const vencido = Date.now() >= new Date(p.vence).getTime();
      return `
        <main class="pantalla">
          <div class="centro" style="display:flex;flex-direction:column;align-items:center;gap:16px">
            <div class="circulo">${ICONOS.reloj_alarma}</div>
            <span style="font-size:13px;font-weight:700;letter-spacing:.08em">${vencido ? 'PLAZO VENCIDO' : 'DÍA ' + diasMax() + ' DE ' + diasMax() + ' · ALARMA'}</span>
            <h1>${vencido ? 'Se superó el plazo de tu vehículo' : 'Hoy vence el plazo de tu vehículo'}</h1>
          </div>
          <div class="datos">
            <div><span>Placa</span><b class="titulo" style="font-size:22px">${esc(p.placa)}</b></div>
            <div><span>Día</span><b style="font-size:17px">${Math.min(diaDeParqueo(p.ingreso), diasMax())} de ${diasMax()}</b></div>
            <div><span>Tiempo parqueado</span><b style="font-size:17px">${duracion(ms)}</b></div>
            <div><span>Vence</span><b style="font-size:17px">${vencido ? fechaCorta(p.vence) : 'Hoy, ' + hora(p.vence)}</b></div>
          </div>
          <span style="font-size:15px;line-height:1.5;text-align:center">${vencido ? 'Se genera' : 'Si el vehículo sigue en el parqueadero después de esa hora, se cobra'} una multa de <b>${esc(textoMulta())}</b>.</span>
          <div class="espaciador"></div>
          <div class="campos">
            <button class="btn btn-blanco" id="alSalir" style="height:60px;font-size:18px">YA SALÍ</button>
            <button class="btn btn-linea" id="alApagar">Entendido, apagar alarma</button>
            <span style="font-size:12px;text-align:center;opacity:.9">La alarma se repite cada ${(estado.info.reglas && estado.info.reglas.minutosRepeticionAlarma) || C.MINUTOS_REPETICION_ALARMA} minutos hasta que toques uno de los dos botones.</span>
          </div>
        </main>`;
    },
    eventos: () => {
      const p = parqueoEnAlarma();
      if (!p) { ir('inicio'); return; }
      if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
      on('alSalir', 'click', () => marcarSalida(p.id));
      on('alApagar', 'click', async () => {
        try {
          await api('confirmarAlarma', { token: estado.token, idParqueo: p.id });
          await cargarInfo();
          ir('inicio');
        } catch (err) { alert(err.message); }
      });
    }
  };

  /* ---------------- Historial ---------------- */

  PANTALLAS.historial = {
    html: () => {
      const info = estado.info;
      if (!info) return PANTALLAS.inicio.html();
      const filtro = estado.filtroHistorial || 'todos';
      const placas = Array.from(new Set(info.historial.map(h => h.placa)));
      const lista = info.historial.filter(h => filtro === 'todos' || h.placa === filtro);
      const vencidos = lista.filter(h => h.estado === 'Vencido').length;
      const chip = (valor, texto) => `<button class="chip ${filtro === valor ? 'activo' : ''}" data-filtro="${esc(valor)}">${esc(texto)}</button>`;
      return `
        <main class="pantalla" style="padding-bottom:16px">
          <div style="display:flex;align-items:center;gap:12px">
            <button class="icono-btn" id="volver" aria-label="Volver al inicio" style="background:#fff;border-color:var(--borde)">${ICONOS.atras}</button>
            <h1>Historial</h1>
          </div>
          ${placas.length > 1 ? `<div class="chips">${chip('todos', 'Todos')}${placas.map(pl => chip(pl, pl)).join('')}</div>` : ''}
          <div class="resumen">
            <div><b>${lista.length}</b><small>${lista.length === 1 ? 'parqueo' : 'parqueos'}</small></div>
            <div><b>${lista.filter(h => !h.salida && h.estado !== 'Finalizado').length}</b><small>adentro ahora</small></div>
            <div class="${vencidos ? 'alerta' : ''}"><b>${vencidos}</b><small>${vencidos === 1 ? 'vencido' : 'vencidos'}</small></div>
          </div>
          <div class="historial">
            ${lista.length ? lista.map(h => {
              const hasta = h.salida ? new Date(h.salida) : new Date();
              const diasUsados = diaDeParqueo(h.ingreso, hasta);
              return `
              <div class="registro">
                <div class="arriba"><b class="titulo" style="font-size:16px">${esc(h.placa)} <small class="sub" style="font-weight:500">${esc((h.tipo || '').toLowerCase())}</small></b><span class="estado-pill estado-${esc(h.estado)}">${esc(h.estado === 'Activo' ? 'Adentro' : h.estado)}</span></div>
                <div class="abajo"><span>Entró: ${fechaCorta(h.ingreso)}</span><span>${h.salida ? 'Salió: ' + fechaCorta(h.salida) : 'Sigue adentro'}</span></div>
                <div class="abajo"><span><b style="color:var(--tinta)">${diasUsados} ${diasUsados === 1 ? 'día' : 'días'}</b> de ${diasMax()}</span><span>${duracion(hasta - new Date(h.ingreso))}</span></div>
              </div>`;
            }).join('') : '<span class="vacio">Todavía no tienes parqueos registrados.</span>'}
          </div>
        </main>
        ${htmlNavegacion('historial')}`;
    },
    eventos: () => {
      eventosNavegacion();
      on('volver', 'click', () => ir('inicio'));
      document.querySelectorAll('[data-filtro]').forEach(b => b.addEventListener('click', () => {
        estado.filtroHistorial = b.dataset.filtro;
        ir('historial');
      }));
    }
  };

  /* ---------------- Mis datos ---------------- */

  PANTALLAS.datos = {
    html: () => {
      const info = estado.info;
      if (!info) return PANTALLAS.inicio.html();
      const u = info.usuario;
      return `
        <main class="pantalla" style="padding-bottom:16px">
          <div style="display:flex;align-items:center;gap:12px">
            <button class="icono-btn" id="volver" aria-label="Volver al inicio" style="background:#fff;border-color:var(--borde)">${ICONOS.atras}</button>
            <h1>Mis datos</h1>
          </div>
          <div id="mensaje" class="mensaje oculto" role="alert"></div>
          <div class="tarjeta" style="padding:16px;gap:10px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <b style="font-size:17px">${esc(u.nombre)}</b>
              <button class="btn-texto" id="editar" style="border:1px solid var(--borde);border-radius:10px;height:36px;padding:0 12px;width:auto">Editar</button>
            </div>
            <div class="datos-grid">
              <div><small>Cédula</small><span>${esc(u.cedula)}</span></div>
              <div><small>Teléfono</small><span>${esc(u.telefono)}</span></div>
              <div><small>Correo</small><span>${esc(u.correo)}</span><small style="color:var(--dorado-texto);font-weight:700">Verificado</small></div>
              <div><small>Vivienda</small><span>Torre ${esc(u.torre)} · Apto ${esc(u.apartamento)}</span></div>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h2>Mis vehículos</h2>
            <button id="agregar" style="height:36px;padding:0 12px;border:none;border-radius:10px;background:var(--dorado-claro);font-size:13px;font-weight:700">+ Agregar</button>
          </div>
          <div class="lista-vehiculos">${info.vehiculos.map(v => `
            <div class="mini">
              <button class="quitar" data-quitar="${esc(v.id)}" aria-label="Quitar ${esc(v.placa)}">×</button>
              <small class="sub" style="font-weight:600">${esc(v.tipo.toUpperCase())}</small>
              <b class="titulo" style="font-size:18px">${esc(v.placa)}</b>
              <small style="${v.enParqueadero ? 'color:var(--dorado-texto);font-weight:600' : 'color:var(--gris)'}">${v.enParqueadero ? 'En el parqueadero' : 'Fuera'}</small>
            </div>`).join('') || '<span class="vacio">Sin vehículos</span>'}</div>
          <button class="btn btn-borde" id="cerrar" style="height:48px;font-size:15px;color:var(--rojo);border:1px solid var(--borde)">Cerrar sesión</button>
        </main>
        ${htmlNavegacion('datos')}`;
    },
    eventos: () => {
      eventosNavegacion();
      on('volver', 'click', () => ir('inicio'));
      on('cerrar', 'click', () => { if (confirm('¿Cerrar sesión en este celular?')) cerrarSesion(); });
      on('agregar', 'click', abrirHojaVehiculo);
      on('editar', 'click', abrirHojaEditar);
      document.querySelectorAll('[data-quitar]').forEach(b => b.addEventListener('click', async () => {
        const v = estado.info.vehiculos.find(x => x.id === b.dataset.quitar);
        if (!confirm('¿Quitar el vehículo ' + v.placa + ' de tu cuenta?')) return;
        try {
          await api('quitarVehiculo', { token: estado.token, idVehiculo: v.id });
          await cargarInfo();
          ir('datos');
        } catch (err) { mostrarMensaje(err.message); }
      }));
    }
  };

  function abrirHoja(html, alEnviar) {
    const velo = document.createElement('div');
    velo.className = 'velo';
    velo.innerHTML = `<form class="hoja" novalidate>${html}
      <div id="mensajeHoja" class="mensaje oculto" role="alert"></div>
      <button class="btn btn-principal" type="submit">Guardar</button>
      <button class="btn btn-texto" type="button" data-cerrar>Cancelar</button></form>`;
    document.body.appendChild(velo);
    const cerrar = () => velo.remove();
    velo.addEventListener('click', (e) => { if (e.target === velo || e.target.hasAttribute('data-cerrar')) cerrar(); });
    velo.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await alEnviar(velo);
        cerrar();
      } catch (err) {
        const m = velo.querySelector('#mensajeHoja');
        m.textContent = err.message;
        m.classList.remove('oculto');
      }
    });
    velo.querySelectorAll('.segmento button').forEach(b => b.addEventListener('click', () => {
      velo.querySelectorAll('.segmento button').forEach(x => x.classList.remove('activo'));
      b.classList.add('activo');
    }));
    return velo;
  }

  function abrirHojaVehiculo() {
    abrirHoja(`<h2 style="font-size:18px">Agregar vehículo</h2>
      <div class="segmento"><button type="button" class="activo" data-tipo="Carro">Carro</button><button type="button" data-tipo="Moto">Moto</button></div>
      <label class="campo">Placa<input id="nuevaPlaca" type="text" maxlength="7" autocapitalize="characters" placeholder="ABC123" style="text-transform:uppercase"></label>`,
    async (velo) => {
      const placa = velo.querySelector('#nuevaPlaca').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const tipo = velo.querySelector('.segmento .activo').dataset.tipo;
      if (!placa) throw new Error('Escribe la placa.');
      await api('agregarVehiculo', { token: estado.token, placa: placa, tipo: tipo });
      await cargarInfo();
      ir('datos');
    });
  }

  function abrirHojaEditar() {
    const u = estado.info.usuario;
    abrirHoja(`<h2 style="font-size:18px">Editar mis datos</h2>
      <label class="campo">Nombre completo<input id="eNombre" type="text" value="${esc(u.nombre)}"></label>
      <label class="campo">Teléfono<input id="eTelefono" type="tel" value="${esc(u.telefono)}"></label>
      <div class="fila2">
        <label class="campo">Torre<input id="eTorre" type="text" value="${esc(u.torre)}"></label>
        <label class="campo">Apartamento<input id="eApto" type="text" value="${esc(u.apartamento)}"></label>
      </div>
      <span class="sub">La cédula y el correo no se pueden cambiar desde la app.</span>`,
    async (velo) => {
      await api('actualizarDatos', {
        token: estado.token,
        nombre: velo.querySelector('#eNombre').value, telefono: velo.querySelector('#eTelefono').value,
        torre: velo.querySelector('#eTorre').value, apartamento: velo.querySelector('#eApto').value
      });
      await cargarInfo();
      ir('datos');
    });
  }

  /* ---------------- Arranque ---------------- */

  // Actualiza el contador cada 30 segundos sin recargar del servidor
  setInterval(() => {
    if (estado.pantalla === 'inicio' && estado.info && !document.querySelector('.velo')) {
      if (parqueoEnAlarma() && !estado.alarmaVista[parqueoEnAlarma().id]) { estado.alarmaVista[parqueoEnAlarma().id] = true; ir('alarma'); return; }
      ir('inicio');
    }
  }, 30000);

  // Al volver a la app, recarga la información
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && estado.token && ['inicio', 'datos', 'historial', 'alarma'].includes(estado.pantalla)) {
      try { await cargarInfo(true); ir(parqueoEnAlarma() ? 'alarma' : (['datos', 'historial'].includes(estado.pantalla) ? estado.pantalla : 'inicio')); } catch (e) { /* sin conexión */ }
    }
  });

  // Botón atrás de Android
  const Cap = window.Capacitor;
  if (Cap && Cap.Plugins && Cap.Plugins.App) {
    Cap.Plugins.App.addListener('backButton', () => {
      if (document.querySelector('.velo')) { document.querySelector('.velo').remove(); return; }
      if (['registro', 'verificacion', 'recuperar'].includes(estado.pantalla)) return ir('login');
      if (estado.pantalla === 'datos' || estado.pantalla === 'historial') return ir('inicio');
      Cap.Plugins.App.exitApp();
    });
  }

  N.iniciar(async () => {
    if (!estado.token) return;
    try { await cargarInfo(); ir(parqueoEnAlarma() ? 'alarma' : 'inicio'); } catch (e) { /* sin conexión */ }
  });

  if (estado.token) {
    abrirInicio();
  } else if (estado.correoPendiente) {
    ir('verificacion');
  } else {
    ir('login');
  }

  window.PKApp = { estado: estado, ir: ir };
})();
