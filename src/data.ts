// Scientific constants and unit conversions, numbered as on the back of the
// calculator. Each model keeps the CODATA year it was made with: 2006 in the
// ES PLUS, 2010 in the EX, 2018 in the CW.
export interface Const { id: string; html: string; name: string; v: number; unit: string }
const c = (id: string, html: string, name: string, v: number, unit: string): Const => ({ id, html, name, v, unit });
export const CONSTS: Const[] = [
  c('mp', 'm<sub>p</sub>', 'Proton mass', 1.67262192369e-27, 'kg'),
  c('mn', 'm<sub>n</sub>', 'Neutron mass', 1.67492749804e-27, 'kg'),
  c('me', 'm<sub>e</sub>', 'Electron mass', 9.1093837015e-31, 'kg'),
  c('mmu', 'm<sub>μ</sub>', 'Muon mass', 1.883531627e-28, 'kg'),
  c('a0', 'a<sub>0</sub>', 'Bohr radius', 5.29177210903e-11, 'm'),
  c('h', 'h', 'Planck constant', 6.62607015e-34, 'J s'),
  c('muN', 'μ<sub>N</sub>', 'Nuclear magneton', 5.0507837461e-27, 'J/T'),
  c('muB', 'μ<sub>B</sub>', 'Bohr magneton', 9.2740100783e-24, 'J/T'),
  c('hbar', 'ħ', 'Reduced Planck constant', 1.054571817e-34, 'J s'),
  c('alpha', 'α', 'Fine-structure constant', 7.2973525693e-3, ''),
  c('re', 'r<sub>e</sub>', 'Classical electron radius', 2.8179403262e-15, 'm'),
  c('lc', 'λ<sub>c</sub>', 'Compton wavelength', 2.42631023867e-12, 'm'),
  c('gp', 'γ<sub>p</sub>', 'Proton gyromagnetic ratio', 2.6752218744e8, '1/(s T)'),
  c('lcp', 'λ<sub>cp</sub>', 'Proton Compton wavelength', 1.32140985539e-15, 'm'),
  c('lcn', 'λ<sub>cn</sub>', 'Neutron Compton wavelength', 1.31959090581e-15, 'm'),
  c('Rinf', 'R<sub>∞</sub>', 'Rydberg constant', 10973731.56816, '1/m'),
  c('u', 'u', 'Atomic mass unit', 1.6605390666e-27, 'kg'),
  c('mup', 'μ<sub>p</sub>', 'Proton magnetic moment', 1.41060679736e-26, 'J/T'),
  c('mue', 'μ<sub>e</sub>', 'Electron magnetic moment', -9.2847647043e-24, 'J/T'),
  c('mun', 'μ<sub>n</sub>', 'Neutron magnetic moment', -9.6623651e-27, 'J/T'),
  c('mumu', 'μ<sub>μ</sub>', 'Muon magnetic moment', -4.4904483e-26, 'J/T'),
  c('F', 'F', 'Faraday constant', 96485.33212, 'C/mol'),
  c('qe', 'e', 'Elementary charge', 1.602176634e-19, 'C'),
  c('NA', 'N<sub>A</sub>', 'Avogadro constant', 6.02214076e23, '1/mol'),
  c('k', 'k', 'Boltzmann constant', 1.380649e-23, 'J/K'),
  c('Vm', 'V<sub>m</sub>', 'Molar volume of ideal gas', 0.02271095464, 'm³/mol'),
  c('R', 'R', 'Molar gas constant', 8.314462618, 'J/(mol K)'),
  c('c0', 'c<sub>0</sub>', 'Speed of light in vacuum', 299792458, 'm/s'),
  c('c1', 'c<sub>1</sub>', 'First radiation constant', 3.741771852e-16, 'W m²'),
  c('c2', 'c<sub>2</sub>', 'Second radiation constant', 0.01438776877, 'm K'),
  c('sigma', 'σ', 'Stefan-Boltzmann constant', 5.670374419e-8, 'W/(m² K⁴)'),
  c('eps0', 'ε<sub>0</sub>', 'Electric constant', 8.8541878128e-12, 'F/m'),
  c('mu0', 'μ<sub>0</sub>', 'Magnetic constant', 1.25663706212e-6, 'N/A²'),
  c('phi0', 'Φ<sub>0</sub>', 'Magnetic flux quantum', 2.067833848e-15, 'Wb'),
  c('g', 'g', 'Acceleration of gravity', 9.80665, 'm/s²'),
  c('G0', 'G<sub>0</sub>', 'Conductance quantum', 7.748091729e-5, 'S'),
  c('Z0', 'Z<sub>0</sub>', 'Impedance of vacuum', 376.730313668, 'Ω'),
  c('t', 't', 'Celsius temperature', 273.15, 'K'),
  c('G', 'G', 'Gravitational constant', 6.6743e-11, 'm³/(kg s²)'),
  c('atm', 'atm', 'Standard atmosphere', 101325, 'Pa'),
  // the ClassWiz models carry seven more
  c('RK', 'R<sub>K</sub>', 'Von Klitzing constant', 25812.80745, 'Ω'),
  c('KJ', 'K<sub>J</sub>', 'Josephson constant', 483597.8484e9, 'Hz/V'),
  c('mtau', 'm<sub>τ</sub>', 'Tau mass', 3.16754e-27, 'kg'),
  c('lP', 'l<sub>P</sub>', 'Planck length', 1.616255e-35, 'm'),
  c('tP', 't<sub>P</sub>', 'Planck time', 5.391247e-44, 's'),
  c('RK90', 'R<sub>K-90</sub>', 'Conventional von Klitzing constant', 25812.807, 'Ω'),
  c('KJ90', 'K<sub>J-90</sub>', 'Conventional Josephson constant', 483597.9e9, 'Hz/V'),
];
const OLD: Record<string, [y2010: number, y2006: number]> = {
  mp: [1.672621777e-27, 1.672621637e-27], mn: [1.674927351e-27, 1.674927211e-27], me: [9.10938291e-31, 9.10938215e-31], mmu: [1.883531475e-28, 1.8835313e-28],
  a0: [5.2917721092e-11, 5.2917720859e-11], h: [6.62606957e-34, 6.62606896e-34], muN: [5.05078353e-27, 5.05078324e-27], muB: [9.27400968e-24, 9.27400915e-24],
  hbar: [1.054571726e-34, 1.054571628e-34], alpha: [7.2973525698e-3, 7.2973525376e-3], re: [2.8179403267e-15, 2.8179402894e-15], lc: [2.4263102389e-12, 2.4263102175e-12],
  gp: [2.675222005e8, 2.675222099e8], lcp: [1.32140985623e-15, 1.3214098446e-15], lcn: [1.3195909068e-15, 1.3195908951e-15], Rinf: [10973731.568539, 10973731.568527],
  u: [1.660538921e-27, 1.660538782e-27], mup: [1.410606743e-26, 1.410606662e-26], mue: [-9.2847643e-24, -9.28476377e-24], mun: [-9.6623647e-27, -9.6623641e-27],
  mumu: [-4.49044807e-26, -4.49044786e-26], F: [96485.3365, 96485.3399], qe: [1.602176565e-19, 1.602176487e-19], NA: [6.02214129e23, 6.02214179e23],
  k: [1.3806488e-23, 1.3806504e-23], Vm: [0.022710953, 0.022413996], R: [8.3144621, 8.314472], c1: [3.74177153e-16, 3.74177118e-16],
  c2: [0.01438777, 0.014387752], sigma: [5.670373e-8, 5.6704e-8], eps0: [8.854187817e-12, 8.854187817e-12], mu0: [1.2566370614e-6, 1.2566370614e-6],
  phi0: [2.067833758e-15, 2.067833667e-15], G0: [7.7480917346e-5, 7.7480917004e-5], Z0: [376.730313461, 376.730313461], G: [6.67384e-11, 6.67428e-11],
  RK: [25812.8074434, 0], KJ: [483597.87e9, 0], mtau: [3.16747e-27, 0],
  lP: [1.616199e-35, 0], tP: [5.39106e-44, 0],
};
export const constValue = (id: string, year = 2018): number => (year === 2018 ? 0 : OLD[id]?.[year === 2010 ? 0 : 1]) || CONSTS.find((k) => k.id === id)!.v;
export const CONST_GROUPS: [string, string[]][] = [
  ['Universal', ['h', 'hbar', 'c0', 'eps0', 'mu0', 'Z0', 'G', 'lP', 'tP']],
  ['Electromagnetic', ['muN', 'muB', 'qe', 'phi0', 'G0', 'KJ', 'RK']],
  ['Atomic&Nuclear', ['mp', 'mn', 'me', 'mmu', 'a0', 'alpha', 're', 'lc', 'gp', 'lcp', 'lcn', 'Rinf', 'mup', 'mue', 'mun', 'mumu', 'mtau']],
  ['Physico-Chem', ['u', 'F', 'NA', 'k', 'Vm', 'R', 'c1', 'c2', 'sigma']],
  ['Adopted Values', ['g', 'atm', 'RK90', 'KJ90']],
  ['Other', ['t']],
];

export interface Conv { from: string; to: string; k: number; group: string; inverse?: boolean }
const pairs: [string, string, number, string][] = [
  ['in', 'cm', 2.54, 'Length'], ['ft', 'm', 0.3048, 'Length'], ['yd', 'm', 0.9144, 'Length'], ['mile', 'km', 1.609344, 'Length'],
  ['n mile', 'm', 1852, 'Length'], ['acre', 'm²', 4046.856, 'Area'], ['gal(US)', 'L', 3.785412, 'Volume'], ['gal(UK)', 'L', 4.54609, 'Volume'],
  ['pc', 'km', 3.085678e13, 'Length'], ['km/h', 'm/s', 5 / 18, 'Velocity'], ['oz', 'g', 28.34952, 'Mass'], ['lb', 'kg', 0.45359237, 'Mass'],
  ['atm', 'Pa', 101325, 'Pressure'], ['mmHg', 'Pa', 133.3224, 'Pressure'], ['hp', 'kW', 0.7457, 'Power'], ['kgf/cm²', 'Pa', 98066.5, 'Pressure'],
  ['kgf·m', 'J', 9.80665, 'Energy'], ['lbf/in²', 'kPa', 6.894757, 'Pressure'],
];
/** 01-40, in pairs: there and back. */
export const CONVS: Conv[] = [
  ...pairs.flatMap(([from, to, k, group]): Conv[] => [{ from, to, k, group }, { from: to, to: from, k, group, inverse: true }]),
  { from: '°F', to: '°C', k: 0, group: 'Temperature' }, { from: '°C', to: '°F', k: 0, group: 'Temperature' },
  { from: 'J', to: 'cal', k: 4.1858, group: 'Energy', inverse: true }, { from: 'cal', to: 'J', k: 4.1858, group: 'Energy' },
];
