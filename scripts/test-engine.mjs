import assert from 'node:assert/strict';
import {
  addPlayer,
  applyVerdict,
  assignRoles,
  castVote,
  closeVote,
  createState,
  advanceNight,
  setPick,
  startDay,
  startVote,
  voteCounts,
} from './.engine.mjs';

function makeState() {
  const state = createState('local', null);
  for (let i = 0; i < 15; i += 1) addPlayer(state, `P${i + 1}`, 'local');
  state.setup = {
    mafia: 4,
    don: true,
    sheriff: true,
    doctor: true,
    harlot: true,
    maniac: true,
    lawyer: true,
    bodyguard: true,
    mayor: true,
    jester: true,
  };
  assignRoles(state);
  const roles = [
    'don',
    'mafia',
    'mafia',
    'sheriff',
    'doctor',
    'lawyer',
    'bodyguard',
    'mayor',
    'jester',
    'harlot',
    'maniac',
    'citizen',
    'citizen',
    'citizen',
    'citizen',
  ];
  state.players.forEach((p, i) => {
    p.role = roles[i];
    p.alive = true;
  });
  return state;
}

// Lawyer cancels a lynch.
{
  const state = makeState();
  state.phase = 'night';
  state.night = 1;
  state.nightStep = 'lawyer';
  assert.equal(setPick(state, state.players[11].id), true);
  while (state.phase === 'night') advanceNight(state);
  assert.equal(state.lawyerShield, state.players[11].id);
  startDay(state);
  startVote(state);
  state.votes = Object.fromEntries(
    state.players
      .filter((p) => p.alive)
      .map((p, i) => [p.id, i < 6 ? state.players[11].id : 'skip']),
  );
  closeVote(state);
  assert.equal(state.voteResult?.savedByLawyer, state.players[11].id);
  assert.equal(state.voteResult?.lynchedId, null);
  console.log('lawyer ok');
}

// Bodyguard dies instead of the protected target.
{
  const state = makeState();
  const guard = state.players[6];
  const target = state.players[11];
  state.phase = 'night';
  state.night = 1;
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
  const mayor = state.players[7];
  const target = state.players[11];
  state.votes = { [mayor.id]: target.id };
  assert.equal(voteCounts(state)[target.id], 2);
  console.log('mayor ok');
}

// Jester wins when lynched.
{
  const state = makeState();
  state.phase = 'vote';
  const jester = state.players[8];
  state.votes = Object.fromEntries(
    state.players
      .filter((p) => p.alive)
      .map((p) => [p.id, p.id === jester.id ? 'skip' : jester.id]),
  );
  closeVote(state);
  assert.equal(state.voteResult?.lynchedId, jester.id);
  applyVerdict(state);
  assert.equal(state.winner, 'jester');
  assert.equal(state.phase, 'ended');
  console.log('jester ok');
}

console.log('ALL ENGINE TESTS PASSED');
