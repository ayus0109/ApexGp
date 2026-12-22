export const compounds = ['Soft', 'Medium', 'Hard', 'Intermediate', 'Wet']
export const modes = ['Harvest', 'Medium', 'Hotlap', 'Overtake']
export const limits = {
  frontWing: ['Front wing', 0, 50, 25],
  rearWing: ['Rear wing', 0, 50, 25],
  bias: ['Front brake bias %', 50, 65, 55],
  diff: ['On-throttle differential %', 10, 100, 55],
  ride: ['Ride height mm', 24, 54, 36],
  pressure: ['Pressure psi', 20, 28, 23],
  spring: ['Suspension stiffness', 1, 10, 5],
  fuel: ['Starting fuel kg', 4, 50, 16],
  fov: ['Onboard FOV', 58, 90, 72],
  seat: ['Seat height mm', -50, 70, 0],
  stickDead: ['Stick dead zone %', 0, 25, 9],
  stickCurve: ['Stick response exponent ×100', 100, 220, 145],
  keyRate: ['Keyboard steering rate %', 35, 175, 100],
  pedalDead: ['Trigger dead zone %', 0, 20, 0],
  haptics: ['Controller vibration %', 0, 100, 65],
}
export const choices = {
  compound: ['Auto', ...compounds],
  ers: modes,
  abs: ['Off', 'On'],
  tc: ['Off', 'Medium', 'Full'],
  manual: ['Automatic', 'Manual'],
  pitAssist: ['Off', 'On'],
  brakeAssist: ['Off', 'On'],
}
export function setup(values = {}) {
  const result = {
    compound: 0,
    ers: 1,
    abs: 1,
    tc: 2,
    manual: 0,
    pitAssist: 1,
    brakeAssist: 1,
  }
  for (const [key, [, min, max, base]] of Object.entries(limits))
    result[key] = Math.min(max, Math.max(min, values[key] ?? base))
  for (const [key, list] of Object.entries(choices))
    if (list[values[key]]) result[key] = values[key]
  return result
}
export function settingsForm(values) {
  const config = setup(values)
  return (
    '<div class="tuning">' +
    Object.entries(limits)
      .map(
        ([key, [label, min, max]]) =>
          '<label>' +
          label +
          '<output>' +
          config[key] +
          '</output><input type="range" data-tune="' +
          key +
          '" min="' +
          min +
          '" max="' +
          max +
          '" value="' +
          config[key] +
          '"></label>',
      )
      .join('') +
    Object.entries(choices)
      .map(
        ([key, list], i) =>
          '<label>' +
          [
            'Tyre compound',
            'ERS mode',
            'ABS',
            'Traction control',
            'Transmission',
            'Pit assist',
            'Brake assist',
          ][i] +
          '<select data-tune="' +
          key +
          '">' +
          list
            .map(
              (x, n) =>
                '<option ' +
                (config[key] === n ? 'selected' : '') +
                ' value="' +
                n +
                '">' +
                x +
                '</option>',
            )
            .join('') +
          '</select></label>',
      )
      .join('') +
    '</div>'
  )
}
