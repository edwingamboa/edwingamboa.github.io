// Vuelve a tomar las miniaturas de la portada, entrando a cada página publicada.
// Uso: node herramientas/miniaturas.cjs [nombre ...]   (necesita Playwright)
const { chromium } = require('playwright');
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
  'mi-karaoke': async (p) => {
    // La fecha de la versión no va en la portada: envejece.
    await p.addStyleTag({ content: '#version { visibility: hidden }' });
  },
  'llevame-ve': [viaje('don-chucho', 446), viaje('wilson', 604), viaje('dona-nelly', 66), viaje('segundo-piso', 478)],
};

async function tomar(navegador, nombre, preparar, n) {
  const p = await navegador.newPage({
    viewport: { width: 960, height: 600 },
    deviceScaleFactor: 1.5,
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
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const r = await Promise.allSettled(nombres.map(async (nombre) => {
    for (const [n, preparar] of [paginas[nombre]].flat().entries()) await tomar(navegador, nombre, preparar, n);
  }));
  await navegador.close();
  r.forEach((x, i) => {
    if (x.status === 'rejected') {
      console.error('falló', nombres[i], x.reason.message);
      process.exitCode = 1;
    }
  });
})();
