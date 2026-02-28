/**
 * Движок слота 4×3: RNG, виртуальные барабаны с весами, 20 линий, расчёт выигрыша.
 * Язык: JavaScript (ES5-совместимый для широкой поддержки).
 */

(function (global) {
  'use strict';

  // ----- Конфигурация символов (можно менять для настройки RTP) -----
  // weight: чем выше, тем чаще на барабанах. pay3 / pay4 — множители за 3 и 4 в ряд на линии.
  var SYMBOL_CONFIG = [
    { id: 'seven',   emoji: '7️⃣',  type: 'premium',  weight: 4,  pay3: 50,  pay4: 200 },
    { id: 'bar',     emoji: '📊',  type: 'premium',  weight: 6,  pay3: 30,  pay4: 100 },
    { id: 'bell',    emoji: '🔔',  type: 'rare',     weight: 12, pay3: 15,  pay4: 50  },
    { id: 'mic',     emoji: '🎤',  type: 'rare',     weight: 14, pay3: 12,  pay4: 40  },
    { id: 'crown',   emoji: '👑',  type: 'normal',   weight: 18, pay3: 10,  pay4: 30  },
    { id: 'cherry',  emoji: '🍒',  type: 'normal',   weight: 22, pay3: 8,   pay4: 25  },
    { id: 'heart',   emoji: '❤️',  type: 'normal',   weight: 28, pay3: 5,   pay4: 15  },
    { id: 'star',    emoji: '⭐',  type: 'normal',   weight: 36, pay3: 3,   pay4: 10  }
  ];

  // 20 линий выплат для сетки 4×3. Каждая линия — массив из 4 индексов рядов (0=верх, 1=середина, 2=низ).
  var PAYLINES_20 = [
    [1, 1, 1, 1], [0, 0, 0, 0], [2, 2, 2, 2],
    [0, 1, 1, 0], [2, 1, 1, 2], [1, 0, 0, 1], [1, 2, 2, 1],
    [0, 0, 1, 0], [2, 2, 1, 2], [0, 1, 0, 0], [2, 1, 2, 2],
    [1, 0, 1, 1], [1, 2, 1, 1], [0, 1, 2, 0], [2, 1, 0, 2],
    [1, 0, 0, 0], [1, 2, 2, 2], [0, 0, 0, 1], [2, 2, 2, 1]
  ];

  var COLS = 4;
  var ROWS = 3;
  var NUM_LINES = 20;
  var MIN_REEL_LENGTH = 30;
  var MAX_REEL_LENGTH = 200;

  // Длины виртуальных лент (можно задать свои или случайные в диапазоне)
  var defaultReelLengths = [80, 100, 80, 100];

  // ----- RNG (при необходимости можно заменить на seed-based) -----
  function random() {
    return Math.random();
  }

  function randomInt(min, max) {
    return Math.floor(random() * (max - min + 1)) + min;
  }

  /** Выбор индекса символа по весам. weights — массив чисел. */
  function weightedIndex(weights) {
    var total = 0;
    for (var i = 0; i < weights.length; i++) total += weights[i];
    var r = random() * total;
    var acc = 0;
    for (var j = 0; j < weights.length; j++) {
      acc += weights[j];
      if (r < acc) return j;
    }
    return weights.length - 1;
  }

  var symbolWeights = SYMBOL_CONFIG.map(function (s) { return s.weight; });

  /** Строит виртуальную ленту для одного барабана. */
  function buildVirtualReel(length) {
    var strip = [];
    for (var i = 0; i < length; i++) {
      strip.push(weightedIndex(symbolWeights));
    }
    return strip;
  }

  /** По виртуальной позиции возвращает 3 символа (для 3 рядов). */
  function getVisibleSymbols(strip, stopPosition) {
    var len = strip.length;
    return [
      strip[stopPosition % len],
      strip[(stopPosition + 1) % len],
      strip[(stopPosition + 2) % len]
    ];
  }

  /** Собирает матрицу 4×3 после определения остановок. matrix[col][row] = symbolIndex. */
  function getMatrix(reels, stopPositions) {
    var matrix = [];
    for (var col = 0; col < COLS; col++) {
      matrix.push(getVisibleSymbols(reels[col], stopPositions[col]));
    }
    return matrix;
  }

  /** Оценка одной линии (слева направо). Возвращает { win, count, symbolIndex } для 3 или 4 в ряд. */
  function evaluateLine(matrix, lineDef) {
    var symbols = [];
    for (var col = 0; col < COLS; col++) {
      symbols.push(matrix[col][lineDef[col]]);
    }
    var first = symbols[0];
    var count = 1;
    for (var i = 1; i < symbols.length; i++) {
      if (symbols[i] === first) count++;
      else break;
    }
    if (count < 3) return { win: 0, count: 0, symbolIndex: -1 };
    var sym = SYMBOL_CONFIG[first];
    var mult = count === 4 ? sym.pay4 : sym.pay3;
    return { win: mult, count: count, symbolIndex: first };
  }

  /** Расчёт выигрыша: ставка делится на 20 линий, для каждой выигрышной — ставка_на_линию × множитель. */
  function calculateWin(matrix, totalBet) {
    var betPerLine = totalBet / NUM_LINES;
    var totalWin = 0;
    var winningLines = [];
    var details = [];

    for (var i = 0; i < PAYLINES_20.length; i++) {
      var result = evaluateLine(matrix, PAYLINES_20[i]);
      var lineWin = 0;
      if (result.win > 0) {
        lineWin = betPerLine * result.win;
        totalWin += lineWin;
        winningLines.push({
          lineIndex: i,
          path: PAYLINES_20[i].slice(0),
          symbolIndex: result.symbolIndex,
          symbolId: SYMBOL_CONFIG[result.symbolIndex].id,
          count: result.count,
          multiplier: result.win,
          win: lineWin
        });
      }
      details.push({ lineIndex: i, win: lineWin, result: result });
    }

    return {
      totalWin: totalWin,
      winningLines: winningLines,
      details: details,
      betPerLine: betPerLine
    };
  }

  /**
   * Один спин. Результат определяется RNG до визуализации.
   * @param {number} totalBet — общая ставка.
   * @param {Array<number>} [reelLengths] — длины лент [30..200] для каждого из 4 барабанов.
   * @returns {Object} результат спина.
   */
  function spin(totalBet, reelLengths) {
    var lengths = reelLengths || defaultReelLengths.slice(0);
    for (var i = 0; i < COLS; i++) {
      if (lengths[i] == null || lengths[i] < MIN_REEL_LENGTH) lengths[i] = MIN_REEL_LENGTH;
      if (lengths[i] > MAX_REEL_LENGTH) lengths[i] = MAX_REEL_LENGTH;
    }

    var reels = [];
    var stopPositions = [];
    for (var c = 0; c < COLS; c++) {
      reels.push(buildVirtualReel(lengths[c]));
      stopPositions.push(randomInt(0, lengths[c] - 1));
    }

    var matrix = getMatrix(reels, stopPositions);
    var winResult = calculateWin(matrix, totalBet);

    var symbolsThatPaid = [];
    winResult.winningLines.forEach(function (w) {
      if (symbolsThatPaid.indexOf(w.symbolId) === -1) symbolsThatPaid.push(w.symbolId);
    });

    return {
      matrix: matrix,
      matrixSymbols: matrix.map(function (col) {
        return col.map(function (symIdx) { return SYMBOL_CONFIG[symIdx]; });
      }),
      reels: reels,
      stopPositions: stopPositions,
      totalWin: winResult.totalWin,
      winningLines: winResult.winningLines,
      betPerLine: winResult.betPerLine,
      symbolsThatPaid: symbolsThatPaid,
      debug: {
        reelLengths: lengths.slice(0),
        stopPositions: stopPositions.slice(0),
        details: winResult.details
      }
    };
  }

  // ----- Бонусные функции (заглушки для расширения) -----
  function checkBonusTrigger(/* matrix, totalBet */) {
    return { triggered: false, type: null };
  }

  function executeFreeSpins(/* count, betPerLine */) {
    return { spins: [], totalWin: 0 };
  }

  function executeBonusGame(/* type */) {
    return { win: 0 };
  }

  // ----- API и экспорт -----
  var SlotEngine = {
    COLS: COLS,
    ROWS: ROWS,
    NUM_LINES: NUM_LINES,
    SYMBOL_CONFIG: SYMBOL_CONFIG,
    PAYLINES_20: PAYLINES_20,
    MIN_REEL_LENGTH: MIN_REEL_LENGTH,
    MAX_REEL_LENGTH: MAX_REEL_LENGTH,
    spin: spin,
    getMatrix: getMatrix,
    calculateWin: calculateWin,
    buildVirtualReel: buildVirtualReel,
    setReelLengths: function (lengths) {
      defaultReelLengths = lengths.slice(0, COLS);
    },
    setSymbolWeights: function (weights) {
      if (weights && weights.length === SYMBOL_CONFIG.length) {
        for (var i = 0; i < weights.length; i++) SYMBOL_CONFIG[i].weight = weights[i];
        symbolWeights = SYMBOL_CONFIG.map(function (s) { return s.weight; });
      }
    },
    bonus: {
      checkTrigger: checkBonusTrigger,
      freeSpins: executeFreeSpins,
      bonusGame: executeBonusGame
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SlotEngine;
  } else {
    global.SlotEngine = SlotEngine;
  }
})(typeof window !== 'undefined' ? window : this);
