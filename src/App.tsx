import { RotateCcw, Shuffle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { PuzzleBoard, ReferenceImage, type PuzzlePiece } from './PuzzleBoard';

const BOARD_SIZE = 560;
const GRID_SIZE = 4;
const PIECE_SIZE = BOARD_SIZE / GRID_SIZE;
const BOARD_MARGIN = PIECE_SIZE / 2;
const PLAY_AREA_SIZE = BOARD_SIZE + BOARD_MARGIN * 2;
const PUZZLE_MANIFEST_URL = '/puzzles/manifest.json';

type PuzzleImage = {
  level: number;
  name: string;
  path: string;
};

function getUrlLevel() {
  const level = Number(new URLSearchParams(window.location.search).get('level'));
  return Number.isInteger(level) && level > 0 ? level : null;
}

function createPieces(): PuzzlePiece[] {
  return Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => {
    const row = Math.floor(index / GRID_SIZE);
    const col = index % GRID_SIZE;

    return {
      id: index,
      row,
      col,
      x: Math.random() * (PLAY_AREA_SIZE - PIECE_SIZE),
      y: Math.random() * (PLAY_AREA_SIZE - PIECE_SIZE),
      correctX: BOARD_MARGIN + col * PIECE_SIZE,
      correctY: BOARD_MARGIN + row * PIECE_SIZE,
      size: PIECE_SIZE,
      locked: false,
    };
  });
}

export function App() {
  const [puzzleVersion, setPuzzleVersion] = useState(0);
  const [pieces, setPieces] = useState<PuzzlePiece[]>(() => createPieces());
  const [imageOptions, setImageOptions] = useState<PuzzleImage[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<number | null>(() => getUrlLevel());
  const [selectedImage, setSelectedImage] = useState<HTMLImageElement | null>(null);
  const solvedCount = useMemo(() => pieces.filter((piece) => piece.locked).length, [pieces]);
  const selectedImageOption = useMemo(
    () => imageOptions.find((image) => image.level === selectedLevel) ?? imageOptions[0],
    [imageOptions, selectedLevel],
  );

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

  function resetPuzzle() {
    setPuzzleVersion((current) => current + 1);
    setPieces(createPieces());
  }

  function selectLevel(level: number) {
    setSelectedLevel(level);
    const url = new URL(window.location.href);
    url.searchParams.set('level', String(level));
    window.history.pushState({}, '', url);
    resetPuzzle();
  }

  function solvePuzzle() {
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

        <div className="actions">
          <button type="button" onClick={resetPuzzle} aria-label="Shuffle puzzle">
            <Shuffle size={18} />
            Shuffle
          </button>
          <button type="button" onClick={solvePuzzle} aria-label="Solve puzzle">
            <RotateCcw size={18} />
            Solve
          </button>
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
            <ReferenceImage size={220} gridSize={GRID_SIZE} image={selectedImage} />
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
        </aside>

        <PuzzleBoard
          key={puzzleVersion}
          playAreaSize={PLAY_AREA_SIZE}
          puzzleSize={BOARD_SIZE}
          puzzleOffset={BOARD_MARGIN}
          gridSize={GRID_SIZE}
          image={selectedImage}
          pieces={pieces}
          setPieces={setPieces}
        />
      </section>
    </main>
  );
}
