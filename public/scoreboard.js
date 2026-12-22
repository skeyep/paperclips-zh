// Presentation only. Each rail is one row of the round-robin schedule.
const tournamentBoard = (() => {
  'use strict';
  const get = id => document.getElementById(id);
  const board = get('tournamentResultsTable');
  const heading = get('tournamentHeading');
  const status = get('tourneyDisplay');
  const cells = [...document.querySelectorAll('.table2 td')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const list = board.querySelector('.standings');
  let entrants = [], tracks = [], order = [], maxPoints = 1;
  const motion = new Map();

  // Keep each strategy, its score, and its opponent rails on one DOM node.
  // The DOM follows the visual order so screen readers get the same standings.
  function rank(next, animate = true) {
    const height = animate && !reduced.matches ? list.firstElementChild.offsetHeight : 0;
    next.forEach((entry, i) => {
      const row = tourneyResultsElements[entrants.indexOf(entry)];
      const before = list.children[i];
      if (row !== before) {
        if (list.moveBefore) list.moveBefore(row, before);
        else list.insertBefore(row, before);
      }
      const from = order.indexOf(entry);
      if (!height || from < 0 || from === i || !row.animate) return;
      motion.get(row)?.cancel();
      const rise = from > i;
      const distance = (from - i) * height;
      const anim = row.animate([
        {transform:'translateY(' + distance + 'px)', zIndex:rise ? 2 : 1,
          backgroundColor:rise ? '#eeecdf' : '#fafafa'},
        {transform:'translateY(0)', zIndex:rise ? 2 : 1, backgroundColor:'#fafafa'}
      ], {duration:235, easing:'cubic-bezier(.2,.73,.22,1)'});
      motion.set(row, anim);
    });
    order = next;
  }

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
    delete status.dataset.fullNumber;
    status.removeAttribute('aria-label');
    status.removeAttribute('tabindex');
    for (const animation of motion.values()) animation.cancel();
    motion.clear();
    entrants = tracks = order = [];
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
    rank(players.slice(), false);
  }

  function score(hand, n, animate = true) {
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
    rank(order.slice().sort((a,b) => b.currentScore - a.currentScore), animate);
  }

  function finish(earned, animate = true) {
    clearMatrix();
    heading.textContent = '锦标赛结果';
    status.setAttribute('aria-live', 'polite');
    status.textContent = '预判值 +' + formatWithCommas(earned);
    board.classList.add('settled');
    const payout = lastTournament;
    if (payout) {
      const {selected, scores, multiplier, boost, bonus} = payout;
      const parts = [formatWithCommas(scores[selected])];
      if (multiplier > 1) {
        const position = tiedBehind(strats[selected]) ? '其后 ' + multiplier + ' 种，含同分' : '击败 ' + multiplier + ' 种';
        parts.push(' × ' + multiplier + '（' + position + '）');
      }
      if (boost > 1) parts.push(' × ' + boost + '（心智理论）');
      if (bonus) parts.push(' + ' + formatWithCommas(bonus) + '（名次奖励）');
      if (parts.length > 1) {
        const formula = parts.join('') + ' = ' + formatWithCommas(earned);
        status.dataset.fullNumber = formula;
        status.tabIndex = 0;
        status.setAttribute('aria-label', '预判值 ' + formula);
      }
    }
    rank(results.slice(), animate);
    const best = Math.max(1, results[0].currentScore);
    entrants.forEach((entry,i) => {
      const row = tourneyResultsElements[i];
      player(row, entry);
      row.classList.toggle('chosen', i === (payout?.selected ?? pick));
      row.querySelector('.lanes').style.setProperty('--total', entry.currentScore / best);
    });
    tracks = [];
  }
  return {reset, start, score, finish};
})();
