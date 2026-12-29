// Vuelve a tomar las miniaturas de la portada, entrando a cada página publicada.
// Uso: node herramientas/miniaturas.cjs [nombre ...]   (necesita Playwright)
const { chromium } = require('playwright');
const path = require('path');

const BASE = process.env.BASE || 'https://edwingamboa.github.io/';
const nada = async () => {};

// Qué hacer en cada página antes de la foto, para mostrar el juego y no un formulario.
const paginas = {
  'sofis-land': async (p) => {
    await p.getByText('Empezar mi día').click();
  },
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
  'llevame-ve': async (p) => {
    // El juego deja window.__juego para poner el viaje en un punto exacto.
    await p.waitForFunction(() => window.__juego);
    await p.evaluate(() => {
      const j = window.__juego;
      j.parar();
      j.dia();
      j.empezar('don-chucho', 2);
      j.despejar();
      j.ir(446, 1);
      for (let k = 0; k < 3; k++) j.paso(0.016);
      for (const e of ['globo', 'lugar']) document.getElementById(e).classList.remove('ya');
    });
  },
};

async function tomar(navegador, nombre) {
  const p = await navegador.newPage({
    viewport: { width: 960, height: 600 },
    deviceScaleFactor: 1.5,
  });
  await p.goto(`${BASE}${nombre}/`, { waitUntil: 'load', timeout: 40000 });
  await p.waitForTimeout(2500);
  await paginas[nombre](p);
  await p.waitForTimeout(nombre === 'memory' ? 0 : 2000);
  const destino = path.join(__dirname, '..', 'miniaturas', `${nombre}.jpg`);
  await p.screenshot({ path: destino, type: 'jpeg', quality: 80 });
  console.log('lista', nombre);
}

(async () => {
  const pedidas = process.argv.slice(2);
  const nombres = pedidas.length ? pedidas : Object.keys(paginas);
  const navegador = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const r = await Promise.allSettled(nombres.map((n) => tomar(navegador, n)));
  await navegador.close();
  r.forEach((x, i) => {
    if (x.status === 'rejected') {
      console.error('falló', nombres[i], x.reason.message);
      process.exitCode = 1;
    }
  });
})();
