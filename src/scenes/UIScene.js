// AI-assisted (OpenAI Codex)
import Phaser from 'phaser';
import { colors, formatUnits, panel, progressBar, text } from '../ui/controls.js';

export class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }

  create({ sim, foodPerCrew }) {
    panel(this, 0, 0, 1280, 78, 0x21161d);
    const cards = [
      [sim.state.rescue ? 'RESCUE ARRIVES IN' : 'SOL / SEASON',
        (s) => s.rescue ? `${Math.max(0, s.rescue.arrivalSol - s.sol)} sols` : `${s.sol}/${s.solLimit} · ${s.season}`],
      ['CREDITS', (s) => fmt(s.res.credits, 'credits')],
      ['POWER IN / NEEDED', (s) => `${fmt(s.power.gen)} / ${fmt(s.power.demand, 'power')}`],
      ['WATER / FOOD', (s) => s.rescue
        ? `${fmt(s.res.waterL, 'water')} / ${Math.floor(s.res.foodKg / foodPerCrew + 1e-9)} sols`
        : `${fmt(s.res.waterL, 'water')} / ${fmt(s.res.foodKg, 'food')}`],
      ['SCIENCE / COMMS', (s) => `${s.res.sp} SP / ${fmt(s.power.comms, 'comms')}`],
      [sim.state.rescue ? 'YOU / DOSE' : 'CREW / DOSE', (s) => `${Math.round(s.crew.health * 100)}% / ${fmt(s.crew.dose_mSv, 'dose')}`],
    ];
    const fmt = (value, kind) => formatUnits(value, kind, sim.state.difficulty);
    const labels = cards.map(([label], i) => {
      const x = 25 + 210 * i;
      text(this, x, 14, label, 12, { color: colors.muted, fontStyle: 'bold' });
      return text(this, x, 36, '', 18, { fontStyle: 'bold' });
    });
    const extra = text(this, 735, 92, '', 14, { color: colors.muted });
    const powerWarning = text(this, 445, 61, '', 11, { fontStyle: 'bold' });
    const resourceWarning = text(this, 655, 61, '', 11, { color: '#ffc7a8', fontStyle: 'bold' });
    const spending = text(this, 235, 61, '', 12, { color: '#ffc7a8', fontStyle: 'bold' });
    const mission = progressBar(this, null, 25, 63, 185, 5, 0, colors.mint);
    const rate = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
    const refresh = (state) => {
      cards.forEach(([, get], i) => labels[i].setText(get(state)));
      extra.setText(`Sol ${state.sol} · ${state.season}  /  Battery ${fmt(state.res.batteryWh, 'battery')}  ·  Queued data ${state.res.data}`);
      const deficitW = Math.round(state.power.demand - state.power.gen);
      const offline = state.power.shed.length;
      powerWarning.setColor(offline ? '#ff977b' : '#ffc7a8')
        .setText(offline ? `Power lost · ${offline} offline`
          : deficitW > 0 ? `Power deficit · −${rate.format(deficitW)} W` : '');
      labels[2].setColor(offline ? '#ff977b' : colors.ink);
      const deficitWater = state.water.demand - state.water.production;
      const deficitFood = state.crew.n * foodPerCrew - sim.expectedFoodPerSol;
      const shortages = [];
      if (deficitWater > 0.005) shortages.push(`Water −${rate.format(deficitWater)} L`);
      if (deficitFood > 0.005) shortages.push(`Food −${rate.format(deficitFood)} kg`);
      resourceWarning.setText(shortages.length ? `${shortages.join(' · ')} / sol` : '');
      mission.scaleX = state.sol / state.solLimit;
    };
    let spent = 0;
    const showSpending = (price) => {
      if (price <= 0) return;
      spent += price;
      this.tweens.killTweensOf(spending);
      spending.setText(`−${rate.format(spent)} cr`).setY(64).setAlpha(1);
      this.tweens.add({
        targets: spending, y: 55, alpha: 0, duration: 650, delay: 300,
        onComplete: () => { spent = 0; },
      });
    };
    refresh(sim.state);
    const unsubscribe = [
      sim.on('sol', refresh),
      sim.on('purchase', refresh),
      sim.on('credits:spent', showSpending),
      sim.on('crop:plant', refresh),
      sim.on('crop:remove', refresh),
      sim.on('harvest', () => refresh(sim.state)),
      sim.on('advancement', () => refresh(sim.state)),
    ];
    this.events.once('shutdown', () => unsubscribe.forEach((fn) => fn()));
  }
}
