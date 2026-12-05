import assert from 'node:assert/strict';
import {
  addPlayer,
  applyVerdict,
  assignRoles,
  advanceNight,
  castVote,
  closeVote,
  createState,
  setPick,
  startDay,
  startVote,
  voteCounts,
  actorForStep,
  nightSteps,
  evaluateWinner,
} from '../scripts/.engine.mjs';

function makeState() {
  const state = createState('local', null);
  for (let i = 0; i < 15; i += 1) addPlayer(state, `P${i + 1}`, 'local');
  state.setup = {
    mafia: 4,
    don: true,
    consigliere: true,
    blackmailer: true,
    sheriff: true,
    sergeant: true,
    doctor: true,
    nurse: true,
    harlot: true,
    bodyguard: true,
    vigilante: true,
    hunter: true,
    lawyer: true,
    mayor: true,
    maniac: false,
    jester: false,
  };
  assignRoles(state);
  // 15 players, 15 distinct selectable roles: mafia team 4 + 11 specials, 0 spare citizens.
  const roles = [
    'don',
    'consigliere',
    'blackmailer',
    'sheriff',
    'sergeant',
    'doctor',
    'nurse',
    'hunter',
    'bodyguard',
    'citizen',
    'vigilante',
    'lawyer',
    'mayor',
    'harlot',
    'jester',
  ];
  state.players.forEach((p, i) => {
    p.role = roles[i];
    p.alive = true;
  });
  state.vigilanteShots = 2;
  return state;
}

function startNight1(state) {
  state.phase = 'night';
  state.night = 1;
}

// Lawyer cancels a lynch.
{
  const state = makeState();
  startNight1(state);
  state.nightStep = 'lawyer';
  assert.equal(setPick(state, state.players[9].id), true);
  while (state.phase === 'night') advanceNight(state);
  assert.equal(state.lawyerShield, state.players[9].id);
  startDay(state);
  startVote(state);
  state.votes = Object.fromEntries(
    state.players.filter((p) => p.alive).map((p, i) => [p.id, i < 8 ? state.players[9].id : 'skip']),
  );
  closeVote(state);
  assert.equal(state.voteResult?.savedByLawyer, state.players[9].id);
  assert.equal(state.voteResult?.lynchedId, null);
  console.log('lawyer ok');
}

// Bodyguard dies instead of the protected target.
{
  const state = makeState();
  const guard = state.players[8];
  const target = state.players[9];
  startNight1(state);
  state.nightStep = 'bodyguard';
  assert.equal(setPick(state, target.id), true);
  state.nightStep = 'mafia';
  assert.equal(setPick(state, target.id), true);
  while (state.phase === 'night') advanceNight(state);
  assert.equal(target.alive, true);
  assert.equal(guard.alive, false);
  assert.equal(guard.deathCause, 'bodyguard');
  console.log('bodyguard ok');
}

// Mayor vote counts twice.
{
  const state = makeState();
  state.phase = 'vote';
  const mayor = state.players[12];
  const target = state.players[9];
  state.votes = { [mayor.id]: target.id };
  assert.equal(voteCounts(state)[target.id], 2);
  console.log('mayor ok');
}

// Jester wins when lynched.
{
  const state = makeState();
  state.phase = 'vote';
  const jester = state.players[14];
  state.votes = Object.fromEntries(
    state.players.filter((p) => p.alive).map((p) => [p.id, p.id === jester.id ? 'skip' : jester.id]),
  );
  closeVote(state);
  assert.equal(state.voteResult?.lynchedId, jester.id);
  applyVerdict(state);
  assert.equal(state.winner, 'jester');
  assert.equal(state.phase, 'ended');
  console.log('jester ok');
}

// Consigliere learns the exact role.
{
  const state = makeState();
  startNight1(state);
  state.nightStep = 'consigliere';
  const mayor = state.players[12];
  assert.equal(setPick(state, mayor.id), true);
  const check = state.checks.find((c) => c.kind === 'consigliere');
  assert.equal(check.result, 'exact');
  assert.equal(check.role, 'mayor');
  while (state.phase === 'night') advanceNight(state);
  assert.equal(state.outcome?.consigliereCheck?.role, 'mayor');
  console.log('consigliere ok');
}

// Blackmailer silences the vote of the target next day.
{
  const state = makeState();
  startNight1(state);
  state.nightStep = 'blackmailer';
  const victim = state.players[3];
  assert.equal(setPick(state, victim.id), true);
  while (state.phase === 'night') advanceNight(state);
  assert.equal(state.blackmailedId, victim.id);
  startDay(state);
  startVote(state);
  assert.equal(castVote(state, victim.id, 'skip'), false);
  assert.equal(castVote(state, state.players[9].id, victim.id), true);
  console.log('blackmailer ok');
}

// Vigilante kills and burns a bullet.
{
  const state = makeState();
  startNight1(state);
  state.nightStep = 'vigilante';
  const don = state.players[0];
  assert.equal(setPick(state, don.id), true);
  while (state.phase === 'night') advanceNight(state);
  assert.equal(don.alive, false);
  assert.equal(don.deathCause, 'vigilante');
  assert.equal(state.vigilanteShots, 1);
  console.log('vigilante ok');
}

// Vigilante step disappears after the last bullet.
{
  const state = makeState();
  state.vigilanteShots = 0;
  assert.equal(nightSteps(state).includes('vigilante'), false);
  console.log('vigilante ammo ok');
}

// Hunter takes the marked target when killed at night.
{
  const state = makeState();
  startNight1(state);
  const hunter = state.players[7];
  const marked = state.players[9];
  state.nightStep = 'hunter';
  assert.equal(setPick(state, marked.id), true);
  state.nightStep = 'mafia';
  assert.equal(setPick(state, hunter.id), true);
  while (state.phase === 'night') advanceNight(state);
  assert.equal(hunter.alive, false);
  assert.equal(marked.alive, false);
  assert.equal(marked.deathCause, 'hunter');
  console.log('hunter ok');
}

// Hunter's mark does nothing when the hunter survives.
{
  const state = makeState();
  startNight1(state);
  const marked = state.players[9];
  state.nightStep = 'hunter';
  assert.equal(setPick(state, marked.id), true);
  while (state.phase === 'night') advanceNight(state);
  assert.equal(marked.alive, true);
  console.log('hunter survive ok');
}

// Sergeant inherits checks after the sheriff dies.
{
  const state = makeState();
  state.players[3].alive = false;
  assert.equal(nightSteps(state).includes('sheriff'), true);
  const actor = actorForStep(state, 'sheriff');
  assert.equal(actor.role, 'sergeant');
  startNight1(state);
  state.nightStep = 'sheriff';
  const don = state.players[0];
  assert.equal(setPick(state, don.id), true);
  const check = state.checks.find((c) => c.kind === 'sheriff' && c.actorId === actor.id);
  assert.equal(check.result, 'mafia');
  console.log('sergeant ok');
}

// Nurse inherits healing after the doctor dies.
{
  const state = makeState();
  state.players[5].alive = false;
  const actor = actorForStep(state, 'doctor');
  assert.equal(actor.role, 'nurse');
  startNight1(state);
  const target = state.players[9];
  state.nightStep = 'doctor';
  assert.equal(setPick(state, target.id), true);
  state.nightStep = 'mafia';
  assert.equal(setPick(state, target.id), true);
  while (state.phase === 'night') advanceNight(state);
  assert.equal(target.alive, true);
  assert.equal(state.outcome?.savedId, target.id);
  console.log('nurse ok');
}

// Consigliere counts as mafia in the win check.
{
  const state = makeState();
  state.players.forEach((p) => {
    p.alive = false;
  });
  state.players[0].alive = true; // don
  state.players[1].alive = true; // consigliere
  assert.equal(evaluateWinner(state), 'mafia');
  console.log('mafia share ok');
}

console.log('ALL ENGINE TESTS PASSED');
