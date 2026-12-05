const assert = require('node:assert/strict');
const { game } = require(process.cwd() + '/tests/game-harness.cjs');

function reverse(direction) {
  const g = game();
  g.run(`boating=true; activeVessel='fishing'; player.x=1100; player.y=1400;
    boatPosition={x:player.x,y:player.y}; resetBoatMotion(); boatMotion.velocity=-40`);
  for (let elapsed = 0; elapsed <= 192; elapsed += 16) {
    if (elapsed) g.run(`driveBoat(16,-1,${direction})`);
    if (elapsed % 96 === 0) {
      console.log(elapsed, g.run('({speed:boatMotion.velocity, yaw:boatMotion.heading, motor:boatMotion.steering, sternTravelY:player.y-1400})'));
    }
  }
  assert.ok(g.run('boatMotion.velocity < 0'), 'boat keeps moving backward');
  assert.equal(g.run('Math.sign(boatMotion.heading)'), -direction, 'reverse yaw');
  assert.equal(g.run('Math.sign(boatMotion.steering)'), -direction, 'motor direction');
  assert.equal(g.run('Math.sign(player.y-1400)'), direction, 'stern follows input');
}

function tube() {
  const g = game({beachPass:true});
  g.run(`state.crystals=20; player.x=SURF_SHACK.x; player.y=SURF_SHACK.y+15;
    rentSurfboard(); startSurfing();
    Object.assign(surfSession,{phase:'riding', x:1.47, y:.4, angle:Math.PI, speed:.12, waveSize:1})`);
  const sample = () => g.run(`({phase:surfSession.phase,
    lipRight:Math.max(...surfLipShape(surfRideView()).back.map(point=>point[0])),
    message:surfSession.message})`);
  let previous = sample();
  console.log(0, previous);
  assert.ok(previous.lipRight > 0, 'lip begins in view');
  for (let elapsed = 16; elapsed <= 1200; elapsed += 16) {
    g.run('advanceSurfing(16)');
    const current = sample();
    if (current.phase === 'wipeout') {
      console.log(elapsed - 16, previous, elapsed, current);
      assert.ok(previous.lipRight > 0 && current.lipRight <= 0, 'wipeout at visibility boundary');
      assert.match(current.message, /too deep/i);
      return;
    }
    assert.ok(current.lipRight > 0, 'continued riding after lip disappeared');
    previous = current;
  }
  assert.fail('coasting surfer never wiped out');
}

const scenarios = {'reverse-left':()=>reverse(-1), 'reverse-right':()=>reverse(1), 'tube-boundary':tube};
const scenario = process.argv[2];
if (!Object.hasOwn(scenarios, scenario)) throw Error('Choose ' + Object.keys(scenarios).join(', '));
scenarios[scenario]();
