// AI-assisted (OpenAI Codex)
export function waterSupply({ state, data: { balance }, site, buildings }) {
  const live = state.buildings.filter(({ online }) => online);
  const production = live.reduce((sum, unit) => {
    const config = buildings.get(unit.id);
    return sum + Math.max(0, config.waterLPerSol) * (config.scalesWith ? site.iceFactor : 1);
  }, 0);
  const crewWater = -buildings.get('hab').waterLPerSol * state.crew.n / balance.crew;
  const recycled = live.some(({ id }) => id === 'recycler') ? balance.recycleFraction : 0;
  return { production, crewDemand: crewWater * (1 - recycled) };
}

export function waterSystem(ctx) {
  const { state, data: { balance }, buildings, emit } = ctx;
  const { production, crewDemand } = waterSupply(ctx);
  state.water = { production, demand: 0 };
  state.res.waterL = Math.min(balance.waterCapacity, state.res.waterL + production);
  const draw = (liters) => {
    state.water.demand += liters;
    if (state.res.waterL < liters) return false;
    state.res.waterL -= liters;
    return true;
  };
  state.crew.hydrated = draw(crewDemand);
  if (!state.crew.hydrated) state.metrics.lowWaterSols++;
  for (const unit of state.buildings) {
    unit.watered = false;
    if (unit.id === 'washer') {
      if (!unit.pending) continue;
      const plots = state.buildings.filter((plot) => plot.id === 'plot' && !plot.treated)
        .slice(0, balance.washerBatchPlots);
      if (!plots.length) {
        unit.pending = false;
        unit.washStatus = 'idle';
        continue;
      }
      if (!unit.online || !draw(balance.washerBatchWaterL)) {
        unit.washStatus = unit.online ? 'water' : 'power';
        continue;
      }
      plots.forEach((plot) => { plot.treated = true; });
      unit.pending = false;
      unit.washStatus = 'complete';
      emit('wash:complete', { plots: plots.length });
      continue;
    }
    if (!unit.online || unit.id === 'hab') continue;
    const config = buildings.get(unit.id);
    if (!config.plot || state.crops.some(({ plotUid }) => plotUid === unit.uid)) {
      unit.watered = draw(Math.max(0, -config.waterLPerSol));
    }
  }
}
