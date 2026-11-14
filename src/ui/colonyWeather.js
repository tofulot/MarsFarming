import { colors, text } from './controls.js';

const weatherHazards = {
  dustGlobal: 'Global dust',
  dustRegional: 'Dust storm',
  cold: 'Cold snap',
  coldSnap: 'Cold snap',
  spe: 'Solar particles',
};

function condition(weather) {
  const hazards = weather.active.map(({ id }) => weatherHazards[id]).filter(Boolean);
  return {
    label: hazards.length > 1 ? `${hazards.length} hazards` : hazards[0] ?? 'No hazards',
    hazardous: hazards.length > 0,
  };
}

export function drawForecastBar(scene, group, sim, openForecast) {
  group.clear(true, true);
  const x = 675;
  const width = 408;
  const segmentWidth = width / 4;
  const forecast = sim.forecastWeather(3);
  const timeline = scene.add.zone(x, 104, width, 46).setOrigin(0)
    .setInteractive({ useHandCursor: true })
    .on('pointerdown', openForecast);
  group.add(timeline);

  const track = scene.add.graphics();
  group.add(track);
  track.fillStyle(0x29252a).fillRoundedRect(x, 121, width, 10, 5);

  [sim.getWeather(), ...forecast.days].forEach((day, index) => {
    const start = x + index * segmentWidth;
    const { label, hazardous } = condition(day);
    track.fillStyle(hazardous ? 0xd67957 : 0x689a97).fillRoundedRect(start, 121, segmentWidth, 10, {
      tl: index === 0 ? 5 : 0,
      bl: index === 0 ? 5 : 0,
      tr: index === 3 ? 5 : 0,
      br: index === 3 ? 5 : 0,
    });
    if (index > 0) track.lineStyle(1, colors.background).lineBetween(start, 121, start, 131);
    group.addMultiple([
      text(scene, start + 5, 104, index === 0 ? `NOW · SOL ${day.sol}` : `SOL ${day.sol}`, 10,
        { color: index === 0 ? colors.ink : colors.muted, fontStyle: 'bold' }),
      text(scene, start + 5, 135, `${label} · ${Math.round(day.outsideTempC)}°`, 10,
        { color: hazardous ? '#ffc7a8' : colors.muted }),
    ]);
  });
  track.lineStyle(2, colors.ink).lineBetween(x + 1, 118, x + 1, 133);
}

export function drawColonyWeather(scene, group, sim) {
  const say = (x, y, copy, size, options) => group.add(text(scene, x, y, copy, size, options));
  const now = sim.getWeather();
  const forecast = sim.forecastWeather();
  say(695, 211, `Now · ${condition(now).label} · ${Math.round(now.outsideTempC)} °C · solar index ${now.solarFactor.toFixed(2)}`,
    17, { fontStyle: 'bold' });
  say(695, 240, '7-sol projection · Seasonal model and active events', 15, { color: colors.muted });
  const headers = ['Sol', 'Conditions', 'Outside temp.', 'Solar index', 'Heating', 'Comms'];
  const columns = [695, 748, 865, 975, 1071, 1149];
  headers.forEach((label, i) => say(columns[i], 272, label, 13, { color: colors.muted, fontStyle: 'bold' }));
  forecast.days.forEach((day, row) => {
    const cells = [day.sol, condition(day).label, `${Math.round(day.outsideTempC)} °C`, day.solarFactor.toFixed(2),
      `×${day.heatingFactor}`, `${Math.round(100 * day.commsFactor)}%`];
    cells.forEach((value, i) => say(columns[i], 298 + row * 23, String(value), 15));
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
