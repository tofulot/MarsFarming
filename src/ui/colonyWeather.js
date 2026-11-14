import { colors, text } from './controls.js';

const forecastSols = 10;
const quiet = { label: 'No hazards', color: 0x689a97 };
const mixed = { label: 'Multiple hazards', color: 0xdd819d };
const cold = { label: 'Cold snap', color: 0x88aee8 };
const weatherHazards = {
  dustGlobal: { label: 'Global dust storm', color: 0xd67957 },
  dustRegional: { label: 'Dust storm', color: 0xd67957 },
  cold,
  coldSnap: cold,
  spe: { label: 'Solar particles', color: 0xe4be73 },
};

function condition(weather) {
  const hazards = weather.active.map(({ id }) => weatherHazards[id]).filter(Boolean);
  return hazards.length > 1 ? mixed : hazards[0] ?? quiet;
}

export function drawForecastBar(scene, group, sim, openForecast) {
  group.clear(true, true);
  const x = 675;
  const width = 408;
  const segmentWidth = width / (forecastSols + 1);
  const forecast = sim.forecastWeather(forecastSols);
  const timeline = scene.add.zone(x, 104, width, 46).setOrigin(0)
    .setInteractive({ useHandCursor: true })
    .on('pointerdown', openForecast);
  group.add(timeline);

  const track = scene.add.graphics();
  group.add(track);
  const legend = new Set();
  [sim.getWeather(), ...forecast.days].forEach((day, index) => {
    const start = x + index * segmentWidth;
    const status = condition(day);
    legend.add(status);
    track.fillStyle(status.color).fillRoundedRect(start, 121, segmentWidth, 10, {
      tl: index === 0 ? 5 : 0,
      bl: index === 0 ? 5 : 0,
      tr: index === forecastSols ? 5 : 0,
      br: index === forecastSols ? 5 : 0,
    });
    if (index > 0) track.lineStyle(1, colors.background).lineBetween(start, 121, start, 131);
    group.add(text(scene, start + segmentWidth / 2, 104, index === 0 ? 'NOW' : `+${index}`, 11, {
      color: index === 0 ? colors.ink : colors.muted, fontStyle: 'bold',
    }).setOrigin(0.5, 0));
  });
  track.lineStyle(2, colors.ink).lineBetween(x + 1, 118, x + 1, 133);

  let legendX = x;
  for (const { color, label } of legend) {
    track.fillStyle(color).fillCircle(legendX + 4, 142, 3);
    const key = text(scene, legendX + 12, 135, label, 11, { color: colors.muted });
    group.add(key);
    legendX += key.width + 26;
  }
}

export function drawColonyWeather(scene, group, sim) {
  const say = (x, y, copy, size, options) => group.add(text(scene, x, y, copy, size, options));
  const now = sim.getWeather();
  const forecast = sim.forecastWeather(forecastSols);
  say(695, 211, `Now · ${condition(now).label} · solar index ${now.solarFactor.toFixed(2)}`,
    17, { fontStyle: 'bold' });
  say(695, 239, `${forecastSols}-sol projection · Seasonal model and active events`, 15, { color: colors.muted });
  const headers = ['Sol', 'Conditions', 'Solar index', 'Heating', 'Comms'];
  const columns = [695, 756, 948, 1055, 1149];
  headers.forEach((label, i) => say(columns[i], 272, label, 13, { color: colors.muted, fontStyle: 'bold' }));
  forecast.days.forEach((day, row) => {
    const cells = [day.sol, condition(day).label, day.solarFactor.toFixed(2),
      `×${day.heatingFactor}`, `${Math.round(100 * day.commsFactor)}%`];
    cells.forEach((value, i) => say(columns[i], 292 + row * 17, String(value), 13));
  });
  say(695, 467, 'Solar index is relative to equatorial noon at mean Mars distance.', 13, { color: colors.muted });
  say(695, 489, 'New storms can start during the forecast.', 13, { color: colors.muted });

  const observations = sim.weather.getObservations();
  const pressure = observations.find(({ pressurePa }) => pressurePa !== undefined);
  const gust = observations.find(({ windGustMps }) => windGustMps !== undefined);
  if (pressure && gust) {
    say(695, 522, 'NASA archive · Jezero MEDA', 14, { color: '#ff9f7c', fontStyle: 'bold' });
    say(695, 548, `Initial pressure: ${pressure.pressurePa} Pa · Sols 43–44: gusts ~${gust.windGustMps} m/s`, 14,
      { color: colors.muted });
    say(695, 570, 'Historical readings at Jezero Crater.', 13, { color: colors.muted });
  }
}
