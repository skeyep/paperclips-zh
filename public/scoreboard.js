// One tournament of read-only history, discarded on the next draw.
// A self-match contributes two moves and two payoffs to the same strategy.
const tournamentBoard = (() => {
  'use strict';
  const get = id => document.getElementById(id);
  const picker = get('matchPicker');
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

  for (let i = 0; i < perMatch; i++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(document.createElement('span'), document.createElement('span'));
    button.addEventListener('click', () => { if (finished) highlight(i); });
    get('handHistory').appendChild(button);
    steps.push(button);
  }

  function reset() {
    finished = false;
    viewing = null;
    history.length = 0;
    played.clear();
    picker.replaceChildren();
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
    const match = {row, col, moves:[], hits:[0,0,0,0], rowSum:0, colSum:0};
    history.push(match);
    get('tournamentResultsTable').style.display = '';
    get('matchHands').hidden = false;
    show(match);
  }

  function show(match) {
    viewing = match;
    text(get('horizStrat'), match.row.name);
    text(get('vertStrat'), match.col.name);
    for (const [index, cell] of cells.entries()) {
      const count = cell.querySelector('small');
      count.hidden = false;
      text(count, match.hits[index] + ' 次');
    }
    for (const [index, button] of steps.entries()) {
      button.disabled = !finished;
      const move = match.moves[index];
      if (move) describe(button, move, index);
      else {
        text(button.firstChild, '·');
        text(button.lastChild, '·');
        button.removeAttribute('aria-label');
      }
    }
    if (finished) highlight(match.moves.length - 1);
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
    text(get('rowGain'), '+' + viewing.rowSum);
    text(get('colGain'), '+' + viewing.colSum);
    text(get('handDetail'), '第 ' + (index + 1) + ' 手　' + (same ?
      viewing.row.name + ' 自对局　' + move.x + ' + ' + move.y + ' = ' + (move.x + move.y) + ' 分' :
      viewing.row.name + ' +' + move.x + '　' + viewing.col.name + ' +' + move.y));
    renderScores(finished ? results : strats, move);
  }

  function renderScores(ranking, move) {
    const best = Math.max(1, ...ranking.map(s => s.currentScore));
    tourneyResultsElements.forEach((row, index) => {
      const entry = ranking[index];
      row.hidden = !entry;
      if (!entry) return;
      const count = played.get(entry) || 0;
      const points = gain(entry, move);
      const [name, current, hands, average, score] = row.children;
      text(name, entry.name);
      text(current, points === null ? '场外' : '+' + points);
      text(hands, count);
      text(average, count ? (entry.currentScore / count).toFixed(2) : '—');
      text(score, formatWithCommas(entry.currentScore));
      row.classList.toggle('chosen', entry === (finished ? chosen : strats[pick]));
      row.classList.toggle('playing', points !== null);
      row.style.setProperty('--score', 100 * entry.currentScore / best + '%');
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
    text(get('tournamentHeading'), '锦标赛结果');
    history.forEach((match, i) => {
      picker.add(new Option('第 ' + (i+1) + ' 场　' + match.row.name + ' 对 ' + match.col.name, i));
    });
    picker.selectedIndex = history.length - 1;
    review.hidden = false;
    show(history[picker.selectedIndex]);
  }

  picker.addEventListener('change', () => {
    if (finished && history[picker.selectedIndex]) show(history[picker.selectedIndex]);
  });
  return {reset, start, record, finish, perMatch};
})();
