// Runs after the real page's classic scripts in a disposable browser profile.
function captureScene(name) {
  const boat = name.startsWith('boat');
  const sign = name.endsWith('left') ? -1 : 1;
  const source = document.querySelector('#world');
  const sheet = document.createElement('canvas');
  sheet.width = 3 * 320;
  sheet.height = 200;
  const tiles = sheet.getContext('2d');
  tiles.imageSmoothingEnabled = false;
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  WORLD.viewWidth = source.width = 480;
  WORLD.viewHeight = source.height = 300;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (boat) {
    boating = true;
    activeVessel = 'fishing';
    player.x = 1100;
    player.y = 1400;
    boatPosition = {x:player.x, y:player.y};
    resetBoatMotion();
    boatMotion.velocity = 90;
  } else {
    state.beachPass = true;
    state.crystals = 20;
    player.x = SURF_SHACK.x;
    player.y = SURF_SHACK.y + 15;
    rentSurfboard();
    startSurfing();
    Object.assign(surfSession, {phase:'riding', x:.35, y:.5, speed:.8, waveSize:1, angle:Math.PI});
    keys.add(sign < 0 ? 'arrowleft' : 'arrowright');
  }
  const frames = [8, 16, 24];
  for (let step = 1; step <= frames.at(-1); step++) {
    frame++;
    if (boat) driveBoat(16, 1, sign);
    else advanceSurfing(16);
    const tile = frames.indexOf(step);
    if (tile < 0) continue;
    const x = tile * 320;
    if (boat) {
      ctx.fillStyle = '#70b6be';
      ctx.fillRect(0, 0, 480, 300);
      ctx.save();
      ctx.translate(240 - player.x, 150 - player.y);
      fishingBoatArt(player.x, player.y);
      ctx.restore();
      tiles.drawImage(source, 200, 125, 80, 50, x, 0, 320, 200);
    } else {
      if (surfSession.phase !== 'riding') throw Error('Surfer left the wave before capture');
      drawSurfGame();
      const {riderX} = surfRideView();
      const crest = surfRideCrest(riderX);
      const riderY = crest + surfSession.y * (279 - crest);
      tiles.drawImage(source, riderX - 80, riderY - 50, 160, 100, x, 0, 320, 200);
    }
  }
  return sheet.toDataURL('image/png').split(',')[1];
}
