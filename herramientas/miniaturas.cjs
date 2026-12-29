// Vuelve a tomar las miniaturas de la portada, entrando a cada página publicada.
// Uso: node herramientas/miniaturas.cjs [nombre ...]   (necesita Playwright)
// Con un número toma una sola foto: mi-karaoke-3
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'https://edwingamboa.github.io/';
const nada = async () => {};

const empezarDia = (p) => p.getByText('Empezar mi día').click();

// Sofi contenta en un punto de la calle: se escribe en la partida guardada y se vuelve a abrir.
const enLaCalle = (x) => async (p) => {
  await empezarDia(p);
  await p.goto(`${BASE}sofis-land/version.json`); // al salir, el juego guarda
  await p.evaluate((x) => {
    const g = JSON.parse(localStorage.getItem('sofisland-save'));
    for (const n in g.needs) if (typeof g.needs[n] === 'number') g.needs[n] = 95;
    for (const tarea of g.plan) tarea.status = 'done'; // sin pendientes que la pongan triste
    Object.assign(g, { location: 'street', mallFloor: 0, minutes: 630, satisfaction: 95, mood: 'glücklich' });
    Object.assign(g.player, { x, y: 1200 });
    localStorage.setItem('sofisland-save', JSON.stringify(g));
  }, x);
  await p.goto(`${BASE}sofis-land/`, { waitUntil: 'load' });
};

// ¡Llevame, ve! deja window.__juego para poner el viaje de alguien en un metro exacto.
const viaje = (quien, metro) => async (p) => {
  await p.waitForFunction(() => window.__juego);
  await p.evaluate(([quien, metro]) => {
    const j = window.__juego;
    j.parar();
    j.dia();
    j.empezar(quien, 2);
    j.despejar();
    j.ir(metro, 1);
    for (let k = 0; k < 3; k++) j.paso(0.016);
    for (const e of ['globo', 'lugar']) document.getElementById(e).classList.remove('ya');
  }, [quien, metro]);
};

// Mi karaoke, sin cámara, micro ni YouTube de verdad: usa los simulados de sus pruebas,
// que salen del repo mi-karaoke clonado al lado de este.
const simulado = (archivo) => fs.readFileSync(path.join(__dirname, '..', '..', 'mi-karaoke', 'tests', 'playtest', archivo), 'utf8');
const js = (body) => (r) => r.fulfill({ contentType: 'text/javascript', body });

async function simular(p, segundos) {
  await p.route(/youtube\.com\/iframe_api/, js(`${simulado('fake-youtube.js')}
    YT.Player.prototype.getVideoData = () => ({ title: 'Mi canción', video_id: 'M7lc1UVf-VE' });`));
  await p.route(/oembed/, (r) => r.fulfill({ json: { title: 'Mi canción' }, headers: { 'access-control-allow-origin': '*' } }));
  await p.route(/lrclib|ytimg/, (r) => r.abort());
  await p.route(/pose\.worker/, js(simulado('fake-pose-worker.js')));
  await p.addInitScript((segundos) => {
    window.__songSeconds = segundos;
    const bus = new BroadcastChannel('playtest');
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], cancel() {}, speaking: false, addEventListener() {}, speak: (u) => bus.postMessage(u.text) } });
    // En lugar del micro, una melodía.
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (pide) => {
      if (pide.video) return real(pide);
      const ctx = new AudioContext(), voz = ctx.createOscillator(), sale = ctx.createMediaStreamDestination();
      const notas = [60, 62, 64, 64, 67, 65, 64, 62];
      for (let k = 0; k < 200; k++) voz.frequency.setTargetAtTime(440 * 2 ** ((notas[k % notas.length] - 69) / 12), ctx.currentTime + k * 0.55, 0.03);
      voz.connect(sale);
      voz.start();
      return sale.stream;
    };
  }, segundos);
}

// La letra es propia, escrita para esta foto.
const LETRA = `[00:00.50]Suena el parche en la esquina
[00:04.00]Prendé la luz, subí la voz
[00:08.00]Cantá conmigo esta noche
[00:13.00]Que la loma canta con vos`;

const cantar = async (p) => {
  await simular(p, 100);
  await p.goto(`${BASE}mi-karaoke/cantar/`, { waitUntil: 'load' });
  await p.addStyleTag({ content: '#media { visibility: hidden; height: 0 }' }); // el video simulado no va en la foto
  await p.evaluate((letra) => {
    document.getElementById('url').value = 'https://youtu.be/M7lc1UVf-VE';
    document.getElementById('ytGo').click();
    document.getElementById('lrc').value = letra;
  }, LETRA);
  await p.waitForTimeout(1000);
  await p.evaluate(() => document.getElementById('useLrc').click());
  await p.click('#goMic');
  await p.waitForTimeout(10000);
};

const bailar = (segundos, sigue) => async (p) => {
  await simular(p, segundos);
  await p.goto(`${BASE}mi-karaoke/bailar/`, { waitUntil: 'load' });
  // Sin la columna del video y de la cámara simulada: solo el lienzo.
  await p.addStyleTag({ content: '#play { grid-template-columns: 0 minmax(0, 1fr) !important } #side { position: absolute !important; left: -999px; width: 300px }' });
  await p.click('#pick [data-find]');
  await p.fill('#q', 'https://youtu.be/M7lc1UVf-VE');
  await p.press('#q', 'Enter');
  await p.click('#palettes button:nth-child(1)');
  await p.click('#ready');
  await p.waitForSelector('#calib:not(.hide)');
  await p.waitForSelector('#calib.hide', { state: 'attached' });
  await sigue(p);
};

// Qué hacer en cada página antes de la foto, para mostrar el juego y no un formulario.
// Una lista da varias fotos: nombre.jpg, nombre-2.jpg, nombre-3.jpg…
const paginas = {
  'sofis-land': [empezarDia, enLaCalle(1900), enLaCalle(3990), enLaCalle(6190)],
  memory: async (p) => {
    await p.getByText('Lokal').first().click();
    await p.getByPlaceholder('Spieler 1').fill('Ana');
    await p.getByPlaceholder('Spieler 2').fill('Leo');
    await p.getByText('die Tiere').click();
    await p.locator('select').last().selectOption({ label: '3 × 4 (12 Karten)' });
    await p.getByText('Spiel starten').click();
    await p.waitForTimeout(1500);
    const cartas = p.locator('main button, .board button, .card');
    for (const i of [1, 6]) await cartas.nth(i).click({ timeout: 3000 });
    await p.waitForTimeout(500);
  },
  'jael-en-aleman': async (p) => {
    await p.getByText('Practicar').first().click();
  },
  'sofis-land-vocab': nada,
  'strong-shot': async (p) => {
    // ?shot=describe deja a Edward en una calle, con la cámara lista.
    await p.goto(`${BASE}strong-shot/?shot=describe`, { waitUntil: 'load' });
    await p.waitForTimeout(2000);
  },
  'mi-karaoke': [
    // La fecha de la versión no va en la portada: envejece.
    (p) => p.addStyleTag({ content: '#version { visibility: hidden }' }),
    cantar,
    bailar(75, (p) => p.waitForTimeout(4000)), // más los 2 s de siempre: sale el volcán de colores
    bailar(40, async (p) => {
      // El cuadro terminado, abierto desde la galería y sin su fecha.
      await p.waitForSelector('#end:not(.hide)', { timeout: 70000 });
      await p.addStyleTag({ content: '#artDate { visibility: hidden }' });
      await p.evaluate(() => document.getElementById('quit').click());
      await p.click('#openAlbum');
      await p.locator('#albumList button:has(img, canvas), #albumList img').first().click();
    }),
  ],
  'llevame-ve': [viaje('don-chucho', 446), viaje('wilson', 604), viaje('dona-nelly', 66), viaje('segundo-piso', 478)],
};

async function tomar(navegador, nombre, preparar, n) {
  const p = await navegador.newPage({
    viewport: { width: 960, height: 600 },
    deviceScaleFactor: 1.5,
    serviceWorkers: 'block',
  });
  await p.goto(`${BASE}${nombre}/`, { waitUntil: 'load', timeout: 40000 });
  await p.waitForTimeout(2500);
  await preparar(p);
  await p.waitForTimeout(nombre === 'memory' ? 0 : 2000);
  const destino = path.join(__dirname, '..', 'miniaturas', `${nombre}${n ? `-${n + 1}` : ''}.jpg`);
  await p.screenshot({ path: destino, type: 'jpeg', quality: 80 });
  console.log('lista', path.basename(destino));
  await p.close();
}

(async () => {
  const pedidas = process.argv.slice(2);
  const nombres = pedidas.length ? pedidas : Object.keys(paginas);
  const navegador = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
  });
  const r = await Promise.allSettled(nombres.map(async (nombre) => {
    const [, juego, sola] = paginas[nombre] ? [0, nombre] : nombre.match(/^(.+)-(\d+)$/);
    for (const [n, preparar] of [paginas[juego]].flat().entries()) if (!sola || n + 1 === +sola) await tomar(navegador, juego, preparar, n);
  }));
  await navegador.close();
  r.forEach((x, i) => {
    if (x.status === 'rejected') {
      console.error('falló', nombres[i], x.reason.message);
      process.exitCode = 1;
    }
  });
})();
