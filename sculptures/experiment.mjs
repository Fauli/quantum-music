/** One provenance schema shared by browser exports and generated examples. */
export function experimentData(state, result) {
  const center = result.size / 2, offset = Math.min(4, result.size / 4);
  return {
    schema: 'quantum-wave-studio/v2', source: 'local-exact-simulation', hardwareJob: null,
    model: state.classical ? 'dephased-alternate-xy-walk' : 'coherent-alternate-xy-walk',
    parameters: { ...state }, size: result.size, qubits: state.classical ? null : result.qubits,
    probabilityMass: result.mass, entropyBits: result.entropy,
    probabilities: Array.from(result.probabilities),
    probabilityOrder: 'row-major: y * size + x',
    initialPositions: state.sources === 2 ? [[center - offset, center], [center + offset, center]] : [[center, center]],
    mapping: {
      form: state.form, binning: '2x2', smoothingSigma: state.smoothing,
      heightTransform: 'sqrt(p / max(p)) after smoothing', baseMM: 3, waveHeightMM: state.height,
      ...(state.form === 'vessel' ? {
        coordinateMap: 'map x to angle, map y to height; probability displaces radius',
        coreRadiusMM: 40, vesselHeightMM: 120, radialWallMM: 2.4, seamTaper: 0.055, rimAndFootTaper: 0.1
      } : { coordinateMap: 'map x,y to horizontal plane; probability displaces height', widthMM: 160, edgeTaper: 0.055 })
    }
  };
}
