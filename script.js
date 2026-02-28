(function () {
  'use strict';

  // ---------- Navigation (scroll to section) ----------
  document.querySelectorAll('.nav-links a[data-section], .scroll-indicator[data-section]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      var id = link.getAttribute('data-section');
      var el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // ---------- Slot config: движок в slot-engine.js, здесь только UI и анимация ----------
  var BET_OPTIONS = [0.1, 0.2, 0.5, 1, 2, 5];
  var ROWS = 3;
  var REELS = 4;
  var SPIN_DURATION = 2200;
  var SPIN_STAGGER = 180;
  var DEPOSIT_AMOUNT = 10;
  var REEL_LENGTHS = [80, 100, 80, 100];

  var SYMBOLS = window.SlotEngine ? window.SlotEngine.SYMBOL_CONFIG : [];
  function ensureSymbols() {
    if (SYMBOLS.length === 0 && window.SlotEngine) SYMBOLS = window.SlotEngine.SYMBOL_CONFIG;
  }

  var CONGRAT_MESSAGES = [
    'Сергей, весна пришла — удача в слоты привела!',
    'Крутишь слоты, читаешь рэп — ты сегодня главный цех!',
    'Март первый — день такой: выигрыш большой и рэп живой!',
    'Джекпот в картах, джекпот в слоты — с весной, Сергей, тебе подарки!',
    'От микрофона до казино — с 1 марта тебе всё равно везёт!',
    'Рэп качает, слоты звенят — с Днём Весны, наш Серёга, брат!',
    'Весна, удача, полный зал — Сергей, ты король слот-залов!',
    'Первый март — твой звёздный час, пусть сыплется на тебя золотой запас!'
  ];

  var balance = 2.05;
  var betIndex = 0;
  var lastWin = 0;
  var isSpinning = false;

  var JACKPOT_THRESHOLD = 2;

  var balanceEl = document.getElementById('balance');
  var currentBetEl = document.getElementById('currentBet');
  var spinBtn = document.getElementById('spinBtn');
  var depositBtn = document.getElementById('depositBtn');
  var paytableBtn = document.getElementById('paytableBtn');
  var paytableClose = document.getElementById('paytableClose');
  var paytableModal = document.getElementById('paytableModal');
  var paytableList = document.getElementById('paytableList');
  var reelsContainer = document.getElementById('reels');
  var slotMessage = document.getElementById('slotMessage');
  var slotMessageText = document.getElementById('slotMessageText');
  var confettiEl = document.getElementById('confetti');
  var casinoResultEl = document.getElementById('casinoResult');
  var casinoResultTextEl = document.getElementById('casinoResultText');

  function getBet() {
    return BET_OPTIONS[betIndex];
  }

  function formatByn(num) {
    var s = num.toFixed(2);
    return s.replace('.', ',') + ' BYN';
  }

  function formatBet(num) {
    return num.toFixed(2).replace('.', ',');
  }

  function updateUI() {
    if (balanceEl) balanceEl.textContent = formatByn(balance);
    if (currentBetEl) currentBetEl.textContent = formatBet(getBet());
    var bet = getBet();
    if (spinBtn) {
      if (balance < bet) {
        spinBtn.disabled = true;
        updateResultMessage('lowBalance');
      } else {
        spinBtn.disabled = false;
      }
    }
  }

  function updateResultMessage(type, bet, win) {
    if (!casinoResultEl || !casinoResultTextEl) return;
    casinoResultEl.classList.remove('casino-result--win', 'casino-result--loss', 'casino-result--jackpot');
    if (type === 'lowBalance') {
      casinoResultTextEl.textContent = 'Пополните баланс для игры';
      return;
    }
    if (type === 'idle') {
      casinoResultTextEl.textContent = 'Сделайте ставку и нажмите «Крутить»';
      return;
    }
    if (type === 'spin' && bet != null && win != null) {
      var net = win - bet;
      if (win >= JACKPOT_THRESHOLD) {
        casinoResultEl.classList.add('casino-result--jackpot');
        casinoResultTextEl.textContent = '🎰 Джекпот! +' + formatByn(win);
      } else if (net > 0) {
        casinoResultEl.classList.add('casino-result--win');
        casinoResultTextEl.textContent = 'Выиграл: +' + formatByn(net);
      } else if (net < 0) {
        casinoResultEl.classList.add('casino-result--loss');
        casinoResultTextEl.textContent = 'Проиграл: ' + formatByn(net);
      } else {
        casinoResultTextEl.textContent = 'Ничья — ставка возвращена';
      }
    }
  }

  function buildGridFromSpinResult(result) {
    ensureSymbols();
    var grid = [];
    for (var c = 0; c < REELS; c++) {
      var stripIndices = result.reels[c];
      var strip = stripIndices.map(function (idx) { return SYMBOLS[idx]; });
      grid.push({ strip: strip, startIndex: result.stopPositions[c] });
    }
    return grid;
  }

  function renderPaytable() {
    ensureSymbols();
    paytableList.innerHTML = '';
    SYMBOLS.forEach(function (s) {
      var row = document.createElement('div');
      row.className = 'paytable-row';
      row.innerHTML = '<span class="symbol">' + s.emoji + '</span> ' +
        '3 в ряд: <span class="payout">' + s.pay3 + '</span> · ' +
        '4 в ряд: <span class="payout">' + s.pay4 + '</span>';
      paytableList.appendChild(row);
    });
  }

  paytableBtn.addEventListener('click', function () {
    paytableModal.classList.add('active');
  });
  paytableClose.addEventListener('click', function () {
    paytableModal.classList.remove('active');
  });
  paytableModal.addEventListener('click', function (e) {
    if (e.target === paytableModal) paytableModal.classList.remove('active');
  });

  function createReelDOM() {
    reelsContainer.innerHTML = '';
    for (var c = 0; c < REELS; c++) {
      var col = document.createElement('div');
      col.className = 'reel-column';
      col.dataset.reelIndex = c;
      var strip = document.createElement('div');
      strip.className = 'reel-strip';
      col.appendChild(strip);
      reelsContainer.appendChild(col);
    }
  }

  function getCellHeight() {
    if (window.innerWidth <= 480) return 28;
    if (window.innerWidth <= 768) return 32;
    return 36;
  }

  function renderReels(grid) {
    var cellHeight = getCellHeight();
    var columns = reelsContainer.querySelectorAll('.reel-column');
    grid.forEach(function (colData, c) {
      var strip = columns[c].querySelector('.reel-strip');
      strip.innerHTML = colData.strip.map(function (s) {
        return '<div class="reel-cell">' + s.emoji + '</div>';
      }).join('');
      var start = colData.startIndex !== undefined ? colData.startIndex : 0;
      strip.style.transform = 'translateY(' + (-start * cellHeight) + 'px)';
    });
  }

  function getVisibleGrid(grid) {
    var out = [];
    for (var col = 0; col < REELS; col++) {
      var strip = grid[col].strip;
      var start = grid[col].startIndex !== undefined ? grid[col].startIndex : 0;
      var row = [];
      for (var r = 0; r < ROWS; r++) {
        var idx = (start + r) % strip.length;
        row.push(strip[idx]);
      }
      out.push(row);
    }
    return out;
  }

  function setGridStartIndices(grid, stopIndices) {
    stopIndices.forEach(function (stop, c) {
      var len = grid[c].strip.length;
      grid[c].startIndex = stop % len;
    });
  }

  function winningLinesToCells(winningLines) {
    var cells = [];
    winningLines.forEach(function (w) {
      for (var col = 0; col < REELS; col++) {
        cells.push({ col: col, row: w.path[col] });
      }
    });
    return cells;
  }

  function highlightWinningCells(winningCells) {
    var columns = reelsContainer.querySelectorAll('.reel-column');
    columns.forEach(function (col, c) {
      var cells = col.querySelectorAll('.reel-cell');
      winningCells.forEach(function (wc) {
        if (wc.col === c) {
          var cellIndex = wc.row;
          if (cells[cellIndex]) cells[cellIndex].classList.add('win');
        }
      });
    });
  }

  function clearHighlight() {
    reelsContainer.querySelectorAll('.reel-cell.win').forEach(function (cell) {
      cell.classList.remove('win');
    });
  }

  function showMessageAndConfetti(win) {
    var msg = CONGRAT_MESSAGES[Math.floor(Math.random() * CONGRAT_MESSAGES.length)];
    if (slotMessageText) slotMessageText.textContent = msg;
    if (slotMessage) slotMessage.classList.add('visible');
    if (win > 0) {
      var colors = ['#ffd700', '#cc0000', '#00ff88', '#ff6b00'];
      for (var i = 0; i < 70; i++) {
        var piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.left = Math.random() * 100 + '%';
        piece.style.background = colors[Math.floor(Math.random() * colors.length)];
        piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '0';
        piece.style.animationDelay = Math.random() * 0.5 + 's';
        piece.style.animationDuration = (2 + Math.random() * 2) + 's';
        if (confettiEl) confettiEl.appendChild(piece);
        piece.classList.add('show');
        setTimeout(function () { piece.remove(); }, 4000);
      }
    }
  }

  function spinReel(colIndex, stripLength, stopPosition, duration, delay) {
    return new Promise(function (resolve) {
      var columns = reelsContainer.querySelectorAll('.reel-column');
      var col = columns[colIndex];
      var stripEl = col.querySelector('.reel-strip');
      var cellHeight = getCellHeight();
      var extraSpins = 4 + colIndex;
      var totalScroll = stopPosition + extraSpins * stripLength;
      var finalY = stopPosition * cellHeight;

      col.classList.add('spinning');
      stripEl.style.transition = 'none';
      stripEl.style.transform = 'translateY(0)';

      setTimeout(function () {
        stripEl.style.transition = 'transform ' + duration + 'ms cubic-bezier(0.12, 0.95, 0.25, 1)';
        stripEl.style.transform = 'translateY(' + (-totalScroll * cellHeight) + 'px)';
      }, 50);

      setTimeout(function () {
        stripEl.style.transition = 'none';
        stripEl.style.transform = 'translateY(' + (-finalY) + 'px)';
        col.classList.remove('spinning');
        resolve();
      }, delay + duration + 150);
    });
  }

  function runSpin() {
    if (isSpinning) return;
    var bet = getBet();
    if (balance < bet) return;
    isSpinning = true;
    if (slotMessage) slotMessage.classList.remove('visible');
    clearHighlight();
    lastWin = 0;
    balance -= bet;
    updateUI();

    var reelsWrap = reelsContainer && reelsContainer.parentElement;
    var frameEl = reelsWrap && reelsWrap.parentElement;
    if (spinBtn) spinBtn.classList.add('slot-spin-btn--spinning');
    if (frameEl) frameEl.classList.add('slot-frame--spinning');
    if (reelsWrap) reelsWrap.classList.add('reels-container--spinning');

    var totalBet = getBet();
    var spinResult = window.SlotEngine
      ? window.SlotEngine.spin(totalBet, REEL_LENGTHS)
      : null;

    if (!spinResult) {
      isSpinning = false;
      return;
    }

    var grid = buildGridFromSpinResult(spinResult);
    setGridStartIndices(grid, spinResult.stopPositions);
    renderReels(grid);

    var promises = [];
    for (var c = 0; c < REELS; c++) {
      promises.push(spinReel(
        c,
        spinResult.reels[c].length,
        spinResult.stopPositions[c],
        SPIN_DURATION,
        c * SPIN_STAGGER
      ));
    }

    Promise.all(promises).then(function () {
      if (spinBtn) spinBtn.classList.remove('slot-spin-btn--spinning');
      if (frameEl) frameEl.classList.remove('slot-frame--spinning');
      if (reelsWrap) reelsWrap.classList.remove('reels-container--spinning');
      setGridStartIndices(grid, spinResult.stopPositions);
      lastWin = spinResult.totalWin;
      balance += lastWin;
      updateResultMessage('spin', totalBet, lastWin);
      updateUI();
      if (spinResult.winningLines.length > 0) {
        var winningCells = winningLinesToCells(spinResult.winningLines);
        highlightWinningCells(winningCells);
        showMessageAndConfetti(lastWin);
      } else {
        showMessageAndConfetti(0);
      }
      isSpinning = false;
    });
  }

  spinBtn.addEventListener('click', runSpin);

  if (depositBtn) {
    depositBtn.addEventListener('click', function () {
      balance += DEPOSIT_AMOUNT;
      updateResultMessage('idle');
      updateUI();
    });
  }

  document.querySelectorAll('.casino-bet-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var dir = btn.getAttribute('data-dir');
      if (dir === '+') {
        if (betIndex < BET_OPTIONS.length - 1) betIndex++;
      } else {
        if (betIndex > 0) betIndex--;
      }
      updateUI();
    });
  });

  // ---------- Галерея: клик по фото — открыть в модалке ----------
  document.querySelectorAll('.gallery-item').forEach(function (item) {
    var img = item.querySelector('img');
    if (img) {
      item.addEventListener('click', function () {
        var modal = document.getElementById('galleryModal');
        var modalImg = document.getElementById('galleryModalImg');
        if (modal && modalImg) {
          modalImg.src = img.src;
          modalImg.alt = img.alt;
          modal.classList.add('active');
          modal.setAttribute('aria-hidden', 'false');
        }
      });
    }
  });
  var galleryModalClose = document.getElementById('galleryModalClose');
  if (galleryModalClose) {
    galleryModalClose.addEventListener('click', function () {
      var modal = document.getElementById('galleryModal');
      if (modal) {
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
      }
    });
  }
  var galleryModal = document.getElementById('galleryModal');
  if (galleryModal) {
    galleryModal.addEventListener('click', function (e) {
      if (e.target === galleryModal) {
        galleryModal.classList.remove('active');
        galleryModal.setAttribute('aria-hidden', 'true');
      }
    });
  }

  // ---------- Мини-игры ----------
  // 1) Тест реакции
  var reactionStatusEl = document.getElementById('reactionStatus');
  var reactionStartBtn = document.getElementById('reactionStartBtn');
  var reactionTapBtn = document.getElementById('reactionTapBtn');
  var reactionTimer = null;
  var reactionStartTime = 0;
  var reactionArmed = false;

  if (reactionStartBtn && reactionTapBtn && reactionStatusEl) {
    reactionStartBtn.addEventListener('click', function () {
      if (reactionTimer) clearTimeout(reactionTimer);
      reactionArmed = false;
      reactionTapBtn.disabled = true;
      reactionStatusEl.classList.remove('ready', 'early');
      reactionStatusEl.textContent = 'Жди сигнала...';
      reactionTimer = setTimeout(function () {
        reactionArmed = true;
        reactionStartTime = Date.now();
        reactionTapBtn.disabled = false;
        reactionStatusEl.classList.add('ready');
        reactionStatusEl.textContent = 'ЖМИ!';
      }, 1200 + Math.floor(Math.random() * 2000));
    });

    reactionTapBtn.addEventListener('click', function () {
      if (!reactionArmed) {
        reactionStatusEl.classList.add('early');
        reactionStatusEl.textContent = 'Слишком рано! Запусти заново.';
        return;
      }
      var ms = Date.now() - reactionStartTime;
      reactionArmed = false;
      reactionTapBtn.disabled = true;
      reactionStatusEl.classList.remove('ready');
      reactionStatusEl.textContent = 'Твоя реакция: ' + ms + ' мс';
    });
  }

  // 2) Память района (поиск пар)
  var memoryGridEl = document.getElementById('memoryGrid');
  var memoryMovesEl = document.getElementById('memoryMoves');
  var memoryResetBtn = document.getElementById('memoryResetBtn');
  var memorySymbols = ['🎤', '💰', '🚘', '🕶️', '👑', '🎰', '🔥', '💣'];
  var memoryDeck = [];
  var memoryOpen = [];
  var memoryMatched = [];
  var memoryMoves = 0;
  var memoryLocked = false;

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function renderMemory() {
    if (!memoryGridEl) return;
    memoryGridEl.innerHTML = '';
    for (var i = 0; i < memoryDeck.length; i++) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'memory-card';
      btn.setAttribute('data-i', String(i));
      btn.textContent = '•';
      if (memoryMatched[i]) {
        btn.classList.add('matched');
        btn.textContent = memoryDeck[i];
      } else if (memoryOpen.indexOf(i) >= 0) {
        btn.classList.add('revealed');
        btn.textContent = memoryDeck[i];
      }
      memoryGridEl.appendChild(btn);
    }
    if (memoryMovesEl) memoryMovesEl.textContent = String(memoryMoves);
  }

  function resetMemoryGame() {
    memoryDeck = shuffle(memorySymbols.concat(memorySymbols));
    memoryOpen = [];
    memoryMatched = memoryDeck.map(function () { return false; });
    memoryMoves = 0;
    memoryLocked = false;
    renderMemory();
  }

  if (memoryGridEl) {
    memoryGridEl.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.classList.contains('memory-card') || memoryLocked) return;
      var idx = Number(target.getAttribute('data-i'));
      if (memoryMatched[idx] || memoryOpen.indexOf(idx) >= 0) return;
      memoryOpen.push(idx);
      renderMemory();
      if (memoryOpen.length === 2) {
        memoryMoves += 1;
        var aIdx = memoryOpen[0];
        var bIdx = memoryOpen[1];
        if (memoryDeck[aIdx] === memoryDeck[bIdx]) {
          memoryMatched[aIdx] = true;
          memoryMatched[bIdx] = true;
          memoryOpen = [];
          renderMemory();
        } else {
          memoryLocked = true;
          setTimeout(function () {
            memoryOpen = [];
            memoryLocked = false;
            renderMemory();
          }, 700);
        }
      }
      if (memoryMatched.length && memoryMatched.every(function (x) { return x; })) {
        if (memoryMovesEl) memoryMovesEl.textContent = String(memoryMoves) + ' (готово)';
      }
    });
  }

  if (memoryResetBtn) {
    memoryResetBtn.addEventListener('click', resetMemoryGame);
  }
  resetMemoryGame();

  // 3) Взлом сейфа
  var safeGuessInput = document.getElementById('safeGuessInput');
  var safeGuessBtn = document.getElementById('safeGuessBtn');
  var safeHintEl = document.getElementById('safeHint');
  var safeAttemptsEl = document.getElementById('safeAttempts');
  var safeResetBtn = document.getElementById('safeResetBtn');
  var safeCode = '000';
  var safeAttempts = 0;

  function newSafeCode() {
    safeCode = String(Math.floor(Math.random() * 1000));
    while (safeCode.length < 3) safeCode = '0' + safeCode;
    safeAttempts = 0;
    if (safeAttemptsEl) safeAttemptsEl.textContent = '0';
    if (safeHintEl) safeHintEl.textContent = 'Введи код и жми «Проверить»';
    if (safeGuessInput) safeGuessInput.value = '';
  }

  function checkSafeGuess(guess, code) {
    var exact = 0;
    var present = 0;
    for (var i = 0; i < 3; i++) {
      if (guess[i] === code[i]) exact++;
    }
    for (var j = 0; j < 3; j++) {
      if (code.indexOf(guess[j]) >= 0) present++;
    }
    return { exact: exact, present: present };
  }

  if (safeGuessBtn && safeGuessInput) {
    safeGuessBtn.addEventListener('click', function () {
      var guess = String(safeGuessInput.value || '').trim();
      if (!/^\d{3}$/.test(guess)) {
        if (safeHintEl) safeHintEl.textContent = 'Нужно ровно 3 цифры';
        return;
      }
      safeAttempts++;
      if (safeAttemptsEl) safeAttemptsEl.textContent = String(safeAttempts);
      if (guess === safeCode) {
        if (safeHintEl) safeHintEl.textContent = 'Сейф открыт за ' + safeAttempts + ' попыток! Код: ' + safeCode;
        return;
      }
      var r = checkSafeGuess(guess, safeCode);
      if (safeHintEl) {
        safeHintEl.textContent = 'Совпало цифр: ' + r.present + ', на месте: ' + r.exact;
      }
    });
  }

  if (safeResetBtn) {
    safeResetBtn.addEventListener('click', newSafeCode);
  }
  newSafeCode();

  createReelDOM();
  ensureSymbols();
  if (window.SlotEngine) {
    var initialResult = window.SlotEngine.spin(getBet(), REEL_LENGTHS);
    var initialGrid = buildGridFromSpinResult(initialResult);
    renderReels(initialGrid);
  } else {
    var fallbackStrip = [];
    for (var i = 0; i < 60; i++) fallbackStrip.push({ emoji: '⭐', id: 'star' });
    var initialGrid = [
      { strip: fallbackStrip.slice(), startIndex: 0 },
      { strip: fallbackStrip.slice(), startIndex: 0 },
      { strip: fallbackStrip.slice(), startIndex: 0 },
      { strip: fallbackStrip.slice(), startIndex: 0 }
    ];
    renderReels(initialGrid);
  }
  renderPaytable();
  updateResultMessage('idle');
  updateUI();
})();
