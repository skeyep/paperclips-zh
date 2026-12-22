// One tournament of read-only history, discarded on the next draw.
// A self-match contributes two moves and two payoffs to the same strategy.
const tournamentBoard = (() => {
  'use strict';
  const get = id => document.getElementById(id);
  const review = get('matchReview');
  const progress = get('roundProgress');
  const keys = ['AA', 'AB', 'BA', 'BB'];
  const cells = keys.map(key => get('payoffCell' + key));
  const labels = ['hLabela', 'hLabelb', 'vLabela', 'vLabelb'].map(id => get(id).parentNode);
  const history = [];
  const played = new Map();
  const steps = [];
  let viewing, chosen;
  let finished = false;
  const perMatch = 10;
  const text = (node, value) => {
    if (node.textContent !== String(value)) node.textContent = value;
  };

  // Scores per row/column pairing, keyed by strategy identity, not rank.
  const overview = get('matchOverview');
  const grid = get('matchGrid');
  const seek = get('replayHand');
  const play = get('replayButton');
  let participants = [], buttons = [], replayTimer = 0, frame = perMatch;
  let currentCell = null;
  const sideControls = get('scoreSide');
  const sides = [...sideControls.querySelectorAll('button')];
  sides.forEach((button, i) => button.addEventListener('click', () => {
    sides.forEach((other, k) => other.setAttribute('aria-pressed', String(i === k)));
    grid.classList.toggle('column-scores', i === 1);
  }));

  function arrange() {
    participants = strats.slice();
    overview.hidden = participants.length < 2;
    grid.replaceChildren();
    currentCell = null;
    const dense = participants.length > 4;
    grid.classList.toggle('dense', dense);
    get('matchKey').hidden = dense;
    sideControls.hidden = !dense;
    const head = grid.createTHead().insertRow();
    const body = grid.createTBody();
    function header(row, label, scope) {
      const th = document.createElement('th');
      th.scope = scope;
      const span = document.createElement('span');
      if (/^[AB]100$/.test(label)) span.lang = 'en';
      span.textContent = label;
      th.appendChild(span);
      row.appendChild(th);
    }
    header(head, '行＼列', 'col');
    for (const side of participants) header(head, side.name, 'col');
    buttons = participants.map(row => {
      const line = body.insertRow();
      header(line, row.name, 'row');
      return participants.map(col => {
        const button = document.createElement('button');
        button.type = 'button';
        button.disabled = true;
        button.setAttribute('aria-label', row.name + ' 对 ' + col.name + '，未开赛');
        button.addEventListener('click', () => {
          if (!finished) return;
          const match = history.find(item => item.row === row && item.col === col);
          if (!match) return;
          pause();
          show(match);
        });
        line.insertCell().appendChild(button);
        return button;
      });
    });
    for (const match of history) drawMatch(match, match.moves.length);
  }

  function getCell(match) {
    return buttons[participants.indexOf(match.row)][participants.indexOf(match.col)];
  }

  function focusMatch(match) {
    if (currentCell) {
      currentCell.classList.remove('chosen','current');
      currentCell.setAttribute('aria-pressed','false');
    }
    currentCell = getCell(match);
    currentCell.classList.add(finished ? 'chosen' : 'current');
    currentCell.setAttribute('aria-pressed','true');
    participants.forEach((side,i) => {
      grid.rows[0].cells[i+1].classList.toggle('axis', side === match.col);
      grid.rows[i+1].cells[0].classList.toggle('axis', side === match.row);
    });
  }

  function drawMatch(match, count) {
    const button = getCell(match);
    const move = match.moves[count-1];
    if (!move) return;
    if (!button.children.length) button.append(document.createElement('span'), document.createElement('span'));
    text(button.firstChild, move.rowSum);
    text(button.lastChild, move.colSum);
    button.setAttribute('aria-label', match.row.name + ' 对 ' + match.col.name + '，第 ' +
      count + ' 手，行方累计 ' + move.rowSum + ' 分，列方累计 ' + move.colSum + ' 分');
    button.disabled = !finished;
  }

  function pause() {
    clearTimeout(replayTimer);
    replayTimer = 0;
    text(play, '同步回放');
  }

  // Replaying is entirely presentational. No move selection, RNG or payouts.
  function seekTo(n) {
    frame = n;
    seek.value = String(n);
    seek.style.setProperty('--position', (n-1) * 100 / (perMatch-1) + '%');
    text(get('reviewPosition'), n + ' / ' + perMatch + ' 手');
    seek.setAttribute('aria-valuetext', '全部 ' + history.length + ' 场打完第 ' + n + ' 手');
    for (const match of history) drawMatch(match, n);
    highlight(n-1);
  }

  seek.addEventListener('input', () => {
    pause();
    if (finished) seekTo(Number(seek.value));
  });
  play.addEventListener('click', () => {
    if (!finished) return;
    if (replayTimer) return pause();
    text(play, '暂停');
    function step(n) {
      seekTo(n);
      if (n < perMatch) replayTimer = setTimeout(() => step(n+1), 850);
      else pause();
    }
    step(frame === perMatch ? 1 : frame + 1);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // Reconstruct comparable standings at the same hand of every encounter.
  // Both contributions count when row and column represent the same strategy.
  function syncedScores(n) {
    const scores = new Map(participants.map(side => [side, {moves:0, total:0, gain:0}]));
    for (const match of history) {
      const move = match.moves[n-1];
      const row = scores.get(match.row);
      const col = scores.get(match.col);
      row.moves += n;
      row.total += move.rowSum;
      row.gain += move.x;
      col.moves += n;
      col.total += move.colSum;
      col.gain += move.y;
    }
    return scores;
  }

  for (let i = 0; i < perMatch; i++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(document.createElement('span'), document.createElement('span'));
    button.addEventListener('click', () => {
      pause();
      if (finished) seekTo(i+1);
    });
    get('handHistory').appendChild(button);
    steps.push(button);
  }

  function reset() {
    finished = false;
    viewing = null;
    history.length = 0;
    played.clear();
    pause();
    frame = perMatch;
    arrange();
    get('tournamentResultsTable').classList.remove('ranked');
    review.hidden = get('matchHands').hidden = true;
    get('tournamentResultsTable').style.display = 'none';
    text(get('handNumber'), '');
    text(get('tournamentHeading'), '实时得分');
    progress.value = 0;
    progress.max = rounds * perMatch;
    labels.forEach(el => el.classList.remove('hit'));
    for (const cell of cells) {
      cell.classList.remove('hit');
      cell.querySelector('small').hidden = true;
    }
  }

  function start(row, col) {
    if (participants.length !== strats.length) arrange();
    const match = {row, col, moves:[], hits:[0,0,0,0], rowSum:0, colSum:0};
    history.push(match);
    get('tournamentResultsTable').style.display = '';
    get('matchHands').hidden = false;
    show(match);
  }

  function show(match) {
    viewing = match;
    focusMatch(match);
    text(get('horizStrat'), match.row.name);
    text(get('vertStrat'), match.col.name);
    for (const [index, cell] of cells.entries()) {
      const count = cell.querySelector('small');
      count.hidden = false;
      text(count, match.hits[index] + ' 次');
    }
    for (const [index, button] of steps.entries()) {
      button.disabled = !finished;
      button.classList.remove("future");
      const move = match.moves[index];
      if (move) describe(button, move, index);
      else {
        text(button.firstChild, '·');
        text(button.lastChild, '·');
        button.removeAttribute('aria-label');
      }
    }
    if (finished) highlight(frame - 1);
  }

  function describe(button, move, index) {
    text(button.firstChild, move.a);
    text(button.lastChild, move.b);
    button.setAttribute('aria-label', '第 ' + (index+1) + ' 手，行方 ' + viewing.row.name +
      ' 选 ' + move.a + ' 得 ' + move.x + ' 分，列方 ' + viewing.col.name +
      ' 选 ' + move.b + ' 得 ' + move.y + ' 分');
  }

  function gain(entry, move) {
    if (entry !== viewing.row && entry !== viewing.col) return null;
    return (entry === viewing.row ? move.x : 0) + (entry === viewing.col ? move.y : 0);
  }

  function highlight(index) {
    const move = viewing.moves[index];
    const same = viewing.row === viewing.col;
    for (const [i, button] of steps.entries()) {
      button.classList.toggle('hit', i === index);
      if (finished) button.setAttribute('aria-pressed', String(i === index));
      else button.removeAttribute('aria-pressed');
    }
    cells.forEach((cell, i) => cell.classList.toggle('hit', i === move.index));
    labels.forEach((el, i) => el.classList.toggle('hit',
      i === Math.floor(move.index / 2) || i === 2 + move.index % 2));
    if (finished) {
      cells.forEach((cell,i) => text(cell.querySelector('small'), move.hits[i] + ' 次'));
      steps.forEach((button, i) => button.classList.toggle('future', i > index));
    }
    text(get('rowGain'), '+' + move.rowSum);
    text(get('colGain'), '+' + move.colSum);
    text(get('handDetail'), '第 ' + (index + 1) + ' 手　' + (same ?
      viewing.row.name + ' 自对局　' + move.x + ' + ' + move.y + ' = ' + (move.x + move.y) + ' 分' :
      viewing.row.name + ' +' + move.x + '　' + viewing.col.name + ' +' + move.y));
    const sync = finished && frame !== perMatch;
    text(get('gainLabel'), sync ? '本手合计' : '本手');
    if (finished) {
      text(get('tournamentHeading'), sync ? '同步得分　' + history.length + ' 场 × ' + frame + ' 手' : '锦标赛结果');
    }
    renderScores(finished ? results : strats, move, sync ? syncedScores(frame) : null);
  }

  function renderScores(ranking, move, synced) {
    const scoreOf = side => synced?.get(side)?.total ?? side.currentScore;
    if (synced) ranking = participants.slice().sort((a,b) => scoreOf(b) - scoreOf(a));
    const best = Math.max(1, ...ranking.map(scoreOf));
    tourneyResultsElements.forEach((row, index) => {
      const entry = ranking[index];
      row.hidden = !entry;
      if (!entry) return;
      const count = synced?.get(entry)?.moves ?? played.get(entry) ?? 0;
      const points = synced?.get(entry)?.gain ?? gain(entry, move);
      const total = scoreOf(entry);
      const [name, current, hands, average, score] = row.children;
      text(name, entry.name);
      text(current, points === null ? '场外' : '+' + points);
      text(hands, count);
      text(average, count ? (total / count).toFixed(2) : '—');
      text(score, formatWithCommas(total));
      row.classList.toggle('chosen', entry === (finished ? chosen : strats[pick]));
      row.classList.toggle('playing', points !== null);
      row.style.setProperty('--score', 100 * total / best + '%');
    });
  }

  function record(hm, vm, x, y) {
    const index = (hm - 1) * 2 + vm - 1;
    const [a, b] = keys[index];
    const match = viewing;
    const move = {a, b, index, x, y};
    match.moves.push(move);
    match.rowSum += x;
    match.colSum += y;
    match.hits[index]++;
    move.rowSum = match.rowSum;
    move.colSum = match.colSum;
    move.hits = match.hits.slice();
    drawMatch(match, match.moves.length);
    for (const side of [match.row, match.col]) played.set(side, (played.get(side) || 0) + 1);
    const n = match.moves.length;
    progress.value = (history.length - 1) * perMatch + n;
    text(get('handNumber'), '第 ' + n + ' / ' + perMatch + ' 手');
    text(cells[index].querySelector('small'), match.hits[index] + ' 次');
    describe(steps[n-1], move, n-1);
    highlight(n-1);
  }

  function finish(multiplier, earned) {
    finished = true;
    chosen = strats[pick];
    const bonus = earned - chosen.currentScore * multiplier;
    text(get('tourneyDisplay'), chosen.name + '　' + formatWithCommas(chosen.currentScore) +
      ' × ' + multiplier + (bonus > 0 ? ' + ' + formatWithCommas(bonus) : ''));
    text(get('handNumber'), '预判值 +' + formatWithCommas(earned));
    get('tournamentResultsTable').classList.add('ranked');
    review.hidden = false;
    show(history[history.length-1]);
    seekTo(perMatch);
  }

  return {reset, start, record, finish, perMatch};
})();
