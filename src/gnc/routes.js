// [path, short label, title, summary, group]. Order is the navigation order.
export const rooms = [
  ['', 'Guided tour', 'Guided wheel failure', 'Replay of a reaction wheel failure during nadir pointing.', 'Start here'],
  ['architecture', 'Architecture', 'Architecture', 'Flight software, simulation, ground analysis and verification.', 'Start here'],
  ['attitude-control', 'Live control', 'Attitude control and wheel failure', 'Live closed-loop ADCS simulation: estimation, control, fault isolation and Monte Carlo.', 'Attitude'],
  ['faults', 'Fault replay', 'Fault replay', 'Seeded fault cases compared with a healthy run.', 'Attitude'],
  ['computer', 'Flight software', 'Flight software frames', 'Frame-by-frame inputs and outputs of the C++ flight software.', 'Attitude'],
  ['orbit', 'Orbit and avoidance', 'Orbit raising and collision avoidance', 'Live low-thrust raise, orbit determination, conjunction screening and avoidance burn design.', 'Orbit'],
  ['flex', 'Flexible body', 'Flexible body and notch filter', 'One flexible mode under PD control, with and without a notch filter.', 'Other studies'],
  ['landing', 'Powered descent', 'Powered descent guidance', 'Live minimum-fuel bang-bang Mars descent, replanned in flight under disturbances.', 'Other studies'],
  ['verification', 'Verification', 'Verification', 'Wheel failure and commissioning campaigns, with stored validation results.', 'Verification'],
];
export const route = (i) => 'gnc' + (rooms[i][0] ? '/' + rooms[i][0] : '');
export const url = (key) => '/academic/gnc/' + (key ? key + '/' : '');
