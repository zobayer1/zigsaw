import { RotateCcw, Shuffle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { PuzzleBoard, ReferenceImage, type EdgeProfile, type EdgeShape, type PuzzlePiece } from './PuzzleBoard';

const PUZZLE_MANIFEST_URL = '/puzzles/manifest.json';

type Difficulty = 'easy' | 'medium' | 'hard';

type DifficultyConfig = {
  label: string;
  gridSize: number;
  pieceSize: number;
};

type PuzzleImage = {
  level: number;
  name: string;
  path: string;
};

const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: { label: 'Easy 8x8', gridSize: 8, pieceSize: 70 },
  medium: { label: 'Medium 16x16', gridSize: 16, pieceSize: 56 },
  hard: { label: 'Hard 24x24', gridSize: 24, pieceSize: 44 },
};
const DEFAULT_DIFFICULTY: Difficulty = 'easy';
const DIFFICULTY_OPTIONS = Object.entries(DIFFICULTIES) as Array<[Difficulty, DifficultyConfig]>;

function getUrlLevel() {
  const level = Number(new URLSearchParams(window.location.search).get('level'));
  return Number.isInteger(level) && level > 0 ? level : null;
}

function getUrlDifficulty() {
  const difficulty = new URLSearchParams(window.location.search).get('difficulty');
  return isDifficulty(difficulty) ? difficulty : DEFAULT_DIFFICULTY;
}

function isDifficulty(value: string | null): value is Difficulty {
  return value === 'easy' || value === 'medium' || value === 'hard';
}

function getEdgeHash(row: number, col: number, edge: 'right' | 'bottom') {
  const edgeSalt = edge === 'right' ? 0x9e3779b9 : 0x85ebca6b;
  let hash = Math.imul(row + 1, 0x27d4eb2d) ^ Math.imul(col + 1, 0x165667b1) ^ edgeSalt;
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x2c1b3c6d);
  hash ^= hash >>> 12;
  return hash >>> 0;
}

function getEdgeDirection(row: number, col: number, edge: 'right' | 'bottom') {
  return getEdgeHash(row, col, edge) % 2 === 0 ? 1 : -1;
}

function getEdgeOffset(row: number, col: number, edge: 'right' | 'bottom') {
  const value = (Math.floor(getEdgeHash(row, col, edge) / 2) % 7) - 3;
  return value * 0.025;
}

function createEdge(type: -1 | 0 | 1, offset = 0): EdgeShape {
  return { type, offset };
}

function createEdges(row: number, col: number, gridSize: number): EdgeProfile {
  return {
    top:
      row === 0
        ? createEdge(0)
        : createEdge(-getEdgeDirection(row - 1, col, 'bottom') as -1 | 1, getEdgeOffset(row - 1, col, 'bottom')),
    right:
      col === gridSize - 1
        ? createEdge(0)
        : createEdge(getEdgeDirection(row, col, 'right') as -1 | 1, getEdgeOffset(row, col, 'right')),
    bottom:
      row === gridSize - 1
        ? createEdge(0)
        : createEdge(getEdgeDirection(row, col, 'bottom') as -1 | 1, getEdgeOffset(row, col, 'bottom')),
    left:
      col === 0
        ? createEdge(0)
        : createEdge(-getEdgeDirection(row, col - 1, 'right') as -1 | 1, getEdgeOffset(row, col - 1, 'right')),
  };
}

function createPieces(config: DifficultyConfig): PuzzlePiece[] {
  const { gridSize, pieceSize } = config;
  const puzzleSize = gridSize * pieceSize;
  const boardMargin = pieceSize / 2;
  const playAreaSize = puzzleSize + boardMargin * 2;

  return Array.from({ length: gridSize * gridSize }, (_, index) => {
    const row = Math.floor(index / gridSize);
    const col = index % gridSize;

    return {
      id: index,
      row,
      col,
      edges: createEdges(row, col, gridSize),
      x: Math.random() * (playAreaSize - pieceSize),
      y: Math.random() * (playAreaSize - pieceSize),
      correctX: boardMargin + col * pieceSize,
      correctY: boardMargin + row * pieceSize,
      size: pieceSize,
      locked: false,
    };
  });
}

function formatElapsedTime(elapsedMs: number) {
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
}

export function App() {
  const [puzzleVersion, setPuzzleVersion] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>(() => getUrlDifficulty());
  const [pieces, setPieces] = useState<PuzzlePiece[]>(() => createPieces(DIFFICULTIES[getUrlDifficulty()]));
  const [imageOptions, setImageOptions] = useState<PuzzleImage[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<number | null>(() => getUrlLevel());
  const [selectedImage, setSelectedImage] = useState<HTMLImageElement | null>(null);
  const [timerStartedAt, setTimerStartedAt] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const solvedCount = useMemo(() => pieces.filter((piece) => piece.locked).length, [pieces]);
  const selectedImageOption = useMemo(
    () => imageOptions.find((image) => image.level === selectedLevel) ?? imageOptions[0],
    [imageOptions, selectedLevel],
  );
  const boardConfig = DIFFICULTIES[difficulty];
  const { gridSize, pieceSize } = boardConfig;
  const puzzleSize = gridSize * pieceSize;
  const boardMargin = pieceSize / 2;
  const playAreaSize = puzzleSize + boardMargin * 2;
  const formattedTimer = formatElapsedTime(elapsedMs);

  useEffect(() => {
    let ignore = false;

    fetch(PUZZLE_MANIFEST_URL)
      .then((response) => {
        if (!response.ok) {
          return [];
        }
        return response.json() as Promise<PuzzleImage[]>;
      })
      .then((images) => {
        if (ignore) {
          return;
        }

        setImageOptions(images);
        setSelectedLevel((current) => {
          if (current && images.some((image) => image.level === current)) {
            return current;
          }

          return images[0]?.level ?? null;
        });
      })
      .catch(() => {
        if (!ignore) {
          setImageOptions([]);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedImageOption) {
      return;
    }

    let ignore = false;
    const image = new Image();
    image.onload = () => {
      if (!ignore) {
        setSelectedImage(image);
      }
    };
    image.onerror = () => {
      if (!ignore) {
        setSelectedImage(null);
      }
    };
    image.src = selectedImageOption.path;

    return () => {
      ignore = true;
    };
  }, [selectedImageOption]);

  useEffect(() => {
    if (timerStartedAt === null) {
      return;
    }

    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - timerStartedAt);
    }, 250);

    return () => {
      window.clearInterval(interval);
    };
  }, [timerStartedAt]);

  useEffect(() => {
    if (timerStartedAt === null || solvedCount !== pieces.length) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setElapsedMs(Date.now() - timerStartedAt);
      setTimerStartedAt(null);
    }, 0);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [pieces.length, solvedCount, timerStartedAt]);

  function startTimer() {
    setTimerStartedAt((current) => current ?? Date.now() - elapsedMs);
  }

  function resetTimer() {
    setTimerStartedAt(null);
    setElapsedMs(0);
  }

  function resetPuzzle() {
    resetTimer();
    setPuzzleVersion((current) => current + 1);
    setPieces(createPieces(boardConfig));
  }

  function selectLevel(level: number) {
    setSelectedLevel(level);
    const url = new URL(window.location.href);
    url.searchParams.set('level', String(level));
    window.history.pushState({}, '', url);
    resetPuzzle();
  }

  function selectDifficulty(nextDifficulty: Difficulty) {
    const nextConfig = DIFFICULTIES[nextDifficulty];
    resetTimer();
    setDifficulty(nextDifficulty);
    const url = new URL(window.location.href);
    url.searchParams.set('difficulty', nextDifficulty);
    window.history.pushState({}, '', url);
    setPuzzleVersion((current) => current + 1);
    setPieces(createPieces(nextConfig));
  }

  function solvePuzzle() {
    resetTimer();
    setPieces((current) =>
      current.map((piece) => ({
        ...piece,
        x: piece.correctX,
        y: piece.correctY,
        locked: true,
      })),
    );
  }

  return (
    <main className="app-shell">
      <section className="top-bar" aria-label="Puzzle controls">
        <div>
          <h1>Zigsaw</h1>
          <p>Canvas-first browser puzzle prototype</p>
        </div>
      </section>

      <section className="workspace">
        <aside className="panel" aria-label="Puzzle status">
          <div>
            <span className="label">Progress</span>
            <strong>
              {solvedCount}/{pieces.length}
            </strong>
            <p>Drag a tile near its correct cell to snap it into place.</p>
          </div>

          <div className="reference-panel">
            <span className="label">Reference</span>
            <ReferenceImage size={220} gridSize={gridSize} image={selectedImage} />
          </div>

          <label className="image-picker">
            <span className="label">Image</span>
            <select
              value={selectedImageOption?.level ?? ''}
              onChange={(event) => selectLevel(Number(event.target.value))}
              disabled={imageOptions.length === 0}
            >
              {imageOptions.length === 0 ? (
                <option value="">No local images</option>
              ) : (
                imageOptions.map((image) => (
                  <option key={image.path} value={image.level}>
                    Level {image.level}: {image.name}
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="image-picker">
            <span className="label">Difficulty</span>
            <select
              value={difficulty}
              onChange={(event) => {
                if (isDifficulty(event.target.value)) {
                  selectDifficulty(event.target.value);
                }
              }}
            >
              {DIFFICULTY_OPTIONS.map(([key, config]) => (
                <option key={key} value={key}>
                  {config.label}
                </option>
              ))}
            </select>
          </label>
        </aside>

        <div className="board-column">
          <div className="actions">
            <span className="timer" aria-label="Elapsed time">
              {formattedTimer}
            </span>
            <button type="button" onClick={resetPuzzle} aria-label="Shuffle puzzle">
              <Shuffle size={18} />
              Shuffle
            </button>
            <button type="button" onClick={solvePuzzle} aria-label="Solve puzzle">
              <RotateCcw size={18} />
              Solve
            </button>
          </div>

          <div className="board-stage">
            <PuzzleBoard
              key={puzzleVersion}
              playAreaSize={playAreaSize}
              puzzleSize={puzzleSize}
              puzzleOffset={boardMargin}
              gridSize={gridSize}
              image={selectedImage}
              pieces={pieces}
              setPieces={setPieces}
              onDragStart={startTimer}
            />
          </div>
        </div>
      </section>
    </main>
  );
}
