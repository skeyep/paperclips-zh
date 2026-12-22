// Presentation only. Each rail is one row of the round-robin schedule.
const tournamentBoard = (() => {
  'use strict';
  const get = id => document.getElementById(id);
  const board = get('tournamentResultsTable');
  const heading = get('tournamentHeading');
  const status = get('tourneyDisplay');
  const cells = [...document.querySelectorAll('.table2 td')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let entrants = [], tracks = [], maxPoints = 1;

  function clearMatrix() {
    for (const cell of cells) {
      cell.style.removeProperty('--load');
      cell.removeAttribute('aria-label');
    }
  }

  function reset() {
    board.style.display = 'none';
    board.classList.remove('settled');
    clearMatrix();
    status.textContent = '';
  }

  function player(row, entry) {
    row.hidden = !entry;
    if (!entry) return;
    row.firstElementChild.textContent = entry.name;
    row.lastElementChild.textContent = formatWithCommas(entry.currentScore);
    row.classList.toggle('chosen', entry === strats[pick]);
  }

  function start(players) {
    entrants = players;
    maxPoints = handsPerMatch * Math.max(1, aa, ab, ba, bb);
    heading.textContent = rounds === 1 ? '对局' : rounds + ' 场并行';
    status.setAttribute('aria-live', 'off');
    board.style.display = '';
    board.style.setProperty('--opponents', players.length);
    tracks = [];
    tourneyResultsElements.forEach((row, i) => {
      player(row, players[i]);
      if (!players[i]) return;
      const rail = row.querySelector('.lanes');
      rail.style.removeProperty('--total');
      rail.replaceChildren();
      tracks.push(players.map(opponent => {
        const track = document.createElement('i');
        track.title = players[i].name + ' 对 ' + opponent.name;
        rail.appendChild(track);
        return {track, score:0};
      }));
    });
  }

  function score(hand, n) {
    const counts = [0,0,0,0];
    for (const {row,col,cell,x} of hand) {
      counts[cell]++;
      const lane = tracks[row][col];
      lane.score += x;
      lane.track.style.setProperty('--fraction', lane.score / maxPoints);
    }
    cells.forEach((cell,i) => {
      cell.style.setProperty('--load', counts[i] / hand.length);
      cell.setAttribute('aria-label', '行方 ' + cell.firstChild.textContent + ' 分，列方 ' +
        cell.lastChild.textContent + ' 分，本手 ' + counts[i] + ' 场');
    });
    status.textContent = '第 ' + n + ' / ' + handsPerMatch + ' 手';
    entrants.forEach((entry,i) => {
      const row = tourneyResultsElements[i];
      row.lastElementChild.textContent = formatWithCommas(entry.currentScore);
      row.classList.toggle('chosen', entry === strats[pick]);
    });
  }

  function finish(earned) {
    clearMatrix();
    heading.textContent = '锦标赛结果';
    status.setAttribute('aria-live', 'polite');
    status.textContent = '预判值 +' + formatWithCommas(earned);
    board.classList.add('settled');
    const height = reduced.matches ? 0 : tourneyResultsElements[0].offsetHeight;
    const best = Math.max(1, results[0].currentScore);
    tourneyResultsElements.forEach((row,i) => {
      const entry = results[i];
      player(row, entry);
      if (!entry) return;
      const rail = row.querySelector('.lanes');
      rail.style.setProperty('--total', entry.currentScore / best);
      const from = entrants.indexOf(entry);
      if (height && from >= 0 && from !== i) {
        row.animate([{transform:'translateY(' + (from-i)*height + 'px)'}, {transform:'translateY(0)'}],
          {duration:380, easing:'cubic-bezier(.2,.75,.18,1)'});
      }
    });
    tracks = [];
    entrants = [];
  }
  return {reset, start, score, finish};
})();
