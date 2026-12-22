import { DifficultyLevel, LaneIndex, MathQuestion } from '../types/game';

let nextQuestionId = 1;
const recentPrompts: string[] = [];
const MAX_RECENT_HISTORY = 12;

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface RawProblem {
  prompt: string;
  answer: number;
  category: string;
  distractorPool: number[];
}

function generateLevel1(): RawProblem {
  const type = randInt(0, 3);
  if (type === 0) {
    // Addition (includes classic reference-style 2-digit + 2-digit like 23 + 11)
    const a = randInt(6, 42);
    const b = randInt(5, 35);
    const ans = a + b;
    return {
      prompt: `${a} + ${b}`,
      answer: ans,
      category: 'Addition',
      distractorPool: [ans + 1, ans - 1, ans + 10, ans - 10, ans + 2, ans - 2, a * 2 + b],
    };
  }
  if (type === 1) {
    // Subtraction
    const b = randInt(4, 28);
    const ans = randInt(5, 39);
    const a = ans + b;
    return {
      prompt: `${a} - ${b}`,
      answer: ans,
      category: 'Subtraction',
      distractorPool: [ans + 1, ans - 1, ans + 10, ans - 10, ans + 2, ans + b - 2],
    };
  }
  if (type === 2) {
    // Basic multiplication
    const a = randInt(2, 9);
    const b = randInt(2, 9);
    const ans = a * b;
    return {
      prompt: `${a} × ${b}`,
      answer: ans,
      category: 'Multiplication',
      distractorPool: [ans + a, ans - a, ans + b, ans - b, ans + 2, ans - 2, a + b],
    };
  }
  // Exact basic division
  const divisor = randInt(2, 9);
  const quotient = randInt(2, 10);
  const dividend = divisor * quotient;
  return {
    prompt: `${dividend} ÷ ${divisor}`,
    answer: quotient,
    category: 'Division',
    distractorPool: [quotient + 1, quotient - 1, quotient + 2, quotient - 2, quotient + divisor],
  };
}

function generateLevel2(): RawProblem {
  const type = randInt(0, 4);
  if (type === 0) {
    const a = randInt(18, 89);
    const b = randInt(14, 79);
    const ans = a + b;
    return {
      prompt: `${a} + ${b}`,
      answer: ans,
      category: '2-Digit Addition',
      distractorPool: [ans + 10, ans - 10, ans + 1, ans - 1, ans + 11, ans - 9, ans + 2],
    };
  }
  if (type === 1) {
    const b = randInt(15, 68);
    const ans = randInt(12, 74);
    const a = ans + b;
    return {
      prompt: `${a} - ${b}`,
      answer: ans,
      category: '2-Digit Subtraction',
      distractorPool: [ans + 10, ans - 10, ans + 1, ans - 1, ans + 2, ans - 2, ans + 9],
    };
  }
  if (type === 2) {
    const a = randInt(4, 12);
    const b = randInt(6, 12);
    const ans = a * b;
    return {
      prompt: `${a} × ${b}`,
      answer: ans,
      category: 'Tables',
      distractorPool: [ans + a, ans - a, ans + b, ans - b, ans + 10, ans - 4, ans + 4],
    };
  }
  if (type === 3) {
    const divisor = randInt(3, 12);
    const quotient = randInt(4, 15);
    const dividend = divisor * quotient;
    return {
      prompt: `${dividend} ÷ ${divisor}`,
      answer: quotient,
      category: 'Division',
      distractorPool: [quotient + 1, quotient - 1, quotient + 2, quotient - 2, quotient + 3],
    };
  }
  // Mixed arithmetic
  const a = randInt(3, 9);
  const b = randInt(2, 8);
  const c = randInt(4, 24);
  const useAdd = Math.random() < 0.55;
  const prod = a * b;
  if (useAdd) {
    const ans = prod + c;
    return {
      prompt: `${a} × ${b} + ${c}`,
      answer: ans,
      category: 'Mixed Arithmetic',
      distractorPool: [a * (b + c), ans + 10, ans - 10, ans + a, ans - b, ans + 2],
    };
  }
  const sub = Math.min(c, prod - 2);
  const ans = prod - sub;
  return {
    prompt: `${a} × ${b} - ${sub}`,
    answer: ans,
    category: 'Mixed Arithmetic',
    distractorPool: [ans + sub, ans + 4, ans - 4, ans + 10, ans - 2, ans + 2],
  };
}

function generateLevel3(): RawProblem {
  const type = randInt(0, 4);
  if (type === 0) {
    // Larger multiplication
    const a = randInt(11, 24);
    const b = randInt(4, 12);
    const ans = a * b;
    return {
      prompt: `${a} × ${b}`,
      answer: ans,
      category: 'Multiplication',
      distractorPool: [ans + a, ans - a, ans + b, ans - b, ans + 10, ans - 10, ans + 12],
    };
  }
  if (type === 1) {
    // Exact division with larger numbers
    const divisor = randInt(6, 16);
    const quotient = randInt(8, 22);
    const dividend = divisor * quotient;
    return {
      prompt: `${dividend} ÷ ${divisor}`,
      answer: quotient,
      category: 'Division',
      distractorPool: [quotient + 1, quotient - 1, quotient + 2, quotient - 2, quotient + 4, quotient - 3],
    };
  }
  if (type === 2) {
    // Squares
    const n = randInt(6, 20);
    const ans = n * n;
    return {
      prompt: `${n}²`,
      answer: ans,
      category: 'Squares',
      distractorPool: [(n + 1) * (n + 1), (n - 1) * (n - 1), ans + 10, ans - 10, n * 2, ans + n],
    };
  }
  if (type === 3) {
    // Clean percentages
    const pct = pick([10, 15, 20, 25, 30, 40, 50, 75] as const);
    const baseCandidates =
      pct === 15
        ? [40, 60, 80, 120, 140, 160, 200]
        : pct === 25 || pct === 75
          ? [24, 32, 40, 48, 60, 64, 80, 120, 160, 200]
          : [40, 50, 60, 70, 80, 90, 120, 150, 180, 200, 240];
    const base = pick(baseCandidates);
    const ans = (pct * base) / 100;
    return {
      prompt: `${pct}% of ${base}`,
      answer: ans,
      category: 'Percentages',
      distractorPool: [ans + 5, ans - 5, ans + 10, ans - 10, Math.round(ans * 1.5), ans + 2],
    };
  }
  // Mixed expression with parentheses
  const a = randInt(4, 14);
  const b = randInt(3, 11);
  const c = randInt(2, 7);
  const ans = (a + b) * c;
  return {
    prompt: `(${a} + ${b}) × ${c}`,
    answer: ans,
    category: 'Expressions',
    distractorPool: [a + b * c, ans + c, ans - c, ans + 10, ans - 10, ans + 4],
  };
}

function generateLevel4(): RawProblem {
  const type = randInt(0, 4);
  if (type === 0) {
    // Cubes
    const n = randInt(3, 9);
    const ans = n * n * n;
    return {
      prompt: `${n}³`,
      answer: ans,
      category: 'Cubes',
      distractorPool: [n * n * (n + 1), ans + n * n, ans - n * n, ans + 10, ans - 10, ans + 18],
    };
  }
  if (type === 1) {
    // Squares + or - squares
    const a = randInt(7, 15);
    const b = randInt(3, a - 2);
    const isAdd = Math.random() < 0.5;
    const ans = isAdd ? a * a + b * b : a * a - b * b;
    return {
      prompt: isAdd ? `${a}² + ${b}²` : `${a}² - ${b}²`,
      answer: ans,
      category: 'Powers',
      distractorPool: [
        isAdd ? (a + b) * (a + b) : (a - b) * (a - b),
        ans + 10,
        ans - 10,
        ans + 2 * b,
        ans - 2 * a,
        ans + 4,
      ],
    };
  }
  if (type === 2) {
    // Fractions of whole numbers
    const frac = pick([
      [1, 3],
      [2, 3],
      [3, 4],
      [2, 5],
      [3, 5],
      [4, 5],
      [3, 8],
      [5, 8],
      [5, 6],
    ] as const);
    const [num, den] = frac;
    const mult = randInt(3, 14);
    const base = den * mult;
    const ans = num * mult;
    return {
      prompt: `${num}/${den} of ${base}`,
      answer: ans,
      category: 'Fractions',
      distractorPool: [ans + mult, ans - mult, ans + den, ans - num, ans + 6, ans - 4],
    };
  }
  if (type === 3) {
    // Harder percentages
    const pct = pick([12, 15, 25, 35, 45, 60, 75, 80] as const);
    const base =
      pct === 12
        ? pick([50, 100, 150, 200, 250] as const)
        : pick([40, 60, 80, 120, 140, 160, 200, 240, 300] as const);
    const ans = (pct * base) / 100;
    if (Number.isInteger(ans)) {
      return {
        prompt: `${pct}% of ${base}`,
        answer: ans,
        category: 'Percentages',
        distractorPool: [ans + 6, ans - 6, ans + 10, ans - 10, ans + 12, ans - 4],
      };
    }
    return generateLevel4();
  }
  // Multi-operation
  const a = randInt(6, 16);
  const b = randInt(3, 12);
  const c = randInt(2, 6);
  const d = randInt(5, 25);
  const ans = a * b - c * d;
  if (ans < 4) {
    const fixedAns = a * b + c * randInt(2, 9);
    const d2 = (fixedAns - a * b) / c;
    return {
      prompt: `${a} × ${b} + ${c} × ${d2}`,
      answer: fixedAns,
      category: 'Multi-Op',
      distractorPool: [fixedAns + 10, fixedAns - 10, fixedAns + c, fixedAns - b, fixedAns + 12],
    };
  }
  return {
    prompt: `${a} × ${b} - ${c} × ${d}`,
    answer: ans,
    category: 'Multi-Op',
    distractorPool: [ans + 10, ans - 10, ans + d, ans - c, ans + 6, ans - 6],
  };
}

function buildOptions(correct: number, pool: number[]): [number, number, number] {
  const chosen = new Set<number>([correct]);

  const candidates = shuffle(
    pool
      .map((n) => Math.round(n))
      .filter((n) => Number.isFinite(n) && n !== correct && n > 0),
  );

  for (const val of candidates) {
    if (chosen.size >= 3) break;
    chosen.add(val);
  }

  // Fallback realistic nearby distractors if pool was insufficient
  let attempt = 0;
  while (chosen.size < 3 && attempt < 40) {
    attempt++;
    const delta = pick([1, 2, 3, 4, 5, 6, 8, 10, 12, 15]);
    const sign = Math.random() < 0.5 ? 1 : -1;
    const candidate = Math.max(1, correct + sign * delta);
    if (candidate !== correct) chosen.add(candidate);
  }

  // Extra safety guarantee for distinct positive numbers
  let step = 1;
  while (chosen.size < 3) {
    if (!chosen.has(correct + step)) chosen.add(correct + step);
    step++;
  }

  const finalArr = shuffle(Array.from(chosen)) as [number, number, number];
  return finalArr;
}

export function generateQuestion(difficulty: DifficultyLevel): MathQuestion {
  let raw: RawProblem | null = null;

  for (let i = 0; i < 16; i++) {
    const candidate =
      difficulty === 1
        ? generateLevel1()
        : difficulty === 2
          ? generateLevel2()
          : difficulty === 3
            ? generateLevel3()
            : generateLevel4();

    if (!recentPrompts.includes(candidate.prompt)) {
      raw = candidate;
      break;
    }
    raw = candidate;
  }

  const chosen = raw ?? generateLevel1();
  recentPrompts.push(chosen.prompt);
  if (recentPrompts.length > MAX_RECENT_HISTORY) {
    recentPrompts.shift();
  }

  const options = buildOptions(chosen.answer, chosen.distractorPool);
  const correctLane = options.indexOf(chosen.answer) as LaneIndex;

  return {
    id: nextQuestionId++,
    prompt: chosen.prompt,
    correctAnswer: chosen.answer,
    options,
    correctLane,
    category: chosen.category,
    difficulty,
  };
}

export function resetQuestionHistory(): void {
  recentPrompts.length = 0;
}
