export const DEFAULT_DURATIONS = Object.freeze({ focus:25, short:5, long:15 });
export function validateDurations(value) {
  const result = {};
  for (const phase of ['focus','short','long']) {
    if (!Number.isInteger(value?.[phase]) || value[phase] < 1 || value[phase] > 180) throw new Error('Durasi harus berupa menit utuh antara 1–180.');
    result[phase] = value[phase];
  }
  return result;
}
export function freshTimer(phase, durations, id) {
  if (!Object.hasOwn(DEFAULT_DURATIONS, phase)) throw new Error('Mode timer tidak valid.');
  const seconds = validateDurations(durations)[phase] * 60;
  return { id, phase, duration:seconds, remaining:seconds, endAt:0, running:false, taskId:'' };
}
