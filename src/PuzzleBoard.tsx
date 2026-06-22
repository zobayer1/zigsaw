import { type Dispatch, type PointerEvent, type SetStateAction, useEffect, useRef, useState } from 'react';

export type PuzzlePiece = {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  correctX: number;
  correctY: number;
  size: number;
  locked: boolean;
};

type DragState = {
  pieceId: number;
  offsetX: number;
  offsetY: number;
};

type PuzzleBoardProps = {
  playAreaSize: number;
  puzzleSize: number;
  puzzleOffset: number;
  gridSize: number;
  image: HTMLImageElement | null;
  pieces: PuzzlePiece[];
  setPieces: Dispatch<SetStateAction<PuzzlePiece[]>>;
};

const SNAP_DISTANCE = 46;
const PIECE_RADIUS = 7;

export function PuzzleBoard({
  playAreaSize,
  puzzleSize,
  puzzleOffset,
  gridSize,
  image,
  pieces,
  setPieces,
}: PuzzleBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragState = useRef<DragState | null>(null);
  const [activePieceId, setActivePieceId] = useState<number | null>(null);
  const [cursor, setCursor] = useState<'default' | 'grab' | 'grabbing'>('default');

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (!canvas || !context) {
      return;
    }

    const scale = window.devicePixelRatio || 1;
    canvas.width = playAreaSize * scale;
    canvas.height = playAreaSize * scale;
    context.setTransform(scale, 0, 0, scale, 0, 0);

    drawBoard(context, playAreaSize, puzzleSize, puzzleOffset, gridSize, image, pieces, activePieceId);
  }, [activePieceId, gridSize, image, pieces, playAreaSize, puzzleOffset, puzzleSize]);

  function getPointerPosition(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const scaleX = playAreaSize / rect.width;
    const scaleY = playAreaSize / rect.height;

    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    const pointer = getPointerPosition(event);
    const hitPiece = [...pieces]
      .reverse()
      .find(
        (piece) =>
          !piece.locked &&
          pointer.x >= piece.x &&
          pointer.x <= piece.x + piece.size &&
          pointer.y >= piece.y &&
          pointer.y <= piece.y + piece.size,
      );

    if (!hitPiece) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    setActivePieceId(hitPiece.id);
    setCursor('grabbing');
    dragState.current = {
      pieceId: hitPiece.id,
      offsetX: pointer.x - hitPiece.x,
      offsetY: pointer.y - hitPiece.y,
    };

    setPieces((current) => {
      const selected = current.find((piece) => piece.id === hitPiece.id);
      const rest = current.filter((piece) => piece.id !== hitPiece.id);
      return selected ? [...rest, selected] : current;
    });
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!dragState.current) {
      const pointer = getPointerPosition(event);
      const canDrag = pieces.some((piece) => isPointerInsidePiece(pointer.x, pointer.y, piece));
      setCursor((current) => {
        const nextCursor = canDrag ? 'grab' : 'default';
        return current === nextCursor ? current : nextCursor;
      });
      return;
    }

    const pointer = getPointerPosition(event);
    const { pieceId, offsetX, offsetY } = dragState.current;

    setPieces((current) =>
      current.map((piece) =>
        piece.id === pieceId
          ? {
              ...piece,
              x: clamp(pointer.x - offsetX, 0, playAreaSize - piece.size),
              y: clamp(pointer.y - offsetY, 0, playAreaSize - piece.size),
            }
          : piece,
      ),
    );
  }

  function handlePointerUp(event: PointerEvent<HTMLCanvasElement>) {
    if (!dragState.current) {
      return;
    }

    const { pieceId } = dragState.current;
    dragState.current = null;
    setActivePieceId(null);
    setCursor('default');
    event.currentTarget.releasePointerCapture(event.pointerId);

    setPieces((current) =>
      current.map((piece) => {
        if (piece.id !== pieceId) {
          return piece;
        }

        const pieceCenterX = piece.x + piece.size / 2;
        const pieceCenterY = piece.y + piece.size / 2;
        const targetCenterX = piece.correctX + piece.size / 2;
        const targetCenterY = piece.correctY + piece.size / 2;
        const centerDistance = Math.hypot(pieceCenterX - targetCenterX, pieceCenterY - targetCenterY);
        const closeEnough = centerDistance <= SNAP_DISTANCE;

        return closeEnough ? { ...piece, x: piece.correctX, y: piece.correctY, locked: true } : piece;
      }),
    );
  }

  function handlePointerLeave() {
    if (!dragState.current) {
      setCursor('default');
    }
  }

  return (
    <canvas
      ref={canvasRef}
      className="puzzle-board"
      style={{ width: playAreaSize, height: playAreaSize, cursor }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      aria-label="Jigsaw puzzle board"
    />
  );
}

export function ReferenceImage({
  size,
  gridSize,
  image,
}: {
  size: number;
  gridSize: number;
  image: HTMLImageElement | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');

    if (!canvas || !context) {
      return;
    }

    const scale = window.devicePixelRatio || 1;
    canvas.width = size * scale;
    canvas.height = size * scale;
    context.setTransform(scale, 0, 0, scale, 0, 0);

    drawPuzzleImage(context, size, image);
    drawGrid(context, size, gridSize, 'rgba(255, 255, 255, 0.72)');
  }, [gridSize, image, size]);

  return (
    <canvas
      ref={canvasRef}
      className="reference-image"
      style={{ width: size, height: size }}
      aria-label="Original puzzle image reference"
    />
  );
}

function drawBoard(
  context: CanvasRenderingContext2D,
  playAreaSize: number,
  puzzleSize: number,
  puzzleOffset: number,
  gridSize: number,
  image: HTMLImageElement | null,
  pieces: PuzzlePiece[],
  activePieceId: number | null,
) {
  context.clearRect(0, 0, playAreaSize, playAreaSize);

  context.fillStyle = '#efe7da';
  context.fillRect(0, 0, playAreaSize, playAreaSize);

  drawTargetGrid(context, puzzleSize, puzzleOffset, gridSize);

  const lockedPieces = pieces.filter((piece) => piece.locked);
  const loosePieces = pieces.filter((piece) => !piece.locked && piece.id !== activePieceId);
  const activePiece = pieces.find((piece) => piece.id === activePieceId);

  for (const piece of lockedPieces) {
    drawPiece(context, piece, puzzleSize, puzzleOffset, image, 'locked');
  }

  for (const piece of loosePieces) {
    drawPiece(context, piece, puzzleSize, puzzleOffset, image, 'loose');
  }

  if (activePiece) {
    drawPiece(context, activePiece, puzzleSize, puzzleOffset, image, 'active');
  }
}

function drawPuzzleImage(
  context: CanvasRenderingContext2D,
  boardSize: number,
  image: HTMLImageElement | null,
  x = 0,
  y = 0,
) {
  if (!image) {
    drawImagePlaceholder(context, boardSize, x, y);
    return;
  }

  const sourceSize = Math.min(image.naturalWidth, image.naturalHeight);
  const sourceX = (image.naturalWidth - sourceSize) / 2;
  const sourceY = (image.naturalHeight - sourceSize) / 2;

  context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, x, y, boardSize, boardSize);
}

function drawImagePlaceholder(context: CanvasRenderingContext2D, boardSize: number, x = 0, y = 0) {
  const gradient = context.createLinearGradient(x, y, x + boardSize, y + boardSize);
  gradient.addColorStop(0, '#2f6f73');
  gradient.addColorStop(0.45, '#d8924b');
  gradient.addColorStop(1, '#1e293b');

  context.fillStyle = gradient;
  context.fillRect(x, y, boardSize, boardSize);

  context.fillStyle = 'rgba(255, 255, 255, 0.3)';
  context.beginPath();
  context.arc(x + boardSize * 0.72, y + boardSize * 0.24, boardSize * 0.16, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = 'rgba(13, 35, 42, 0.42)';
  context.beginPath();
  context.moveTo(x, y + boardSize);
  context.lineTo(x + boardSize * 0.34, y + boardSize * 0.42);
  context.lineTo(x + boardSize * 0.56, y + boardSize);
  context.closePath();
  context.fill();

  context.fillStyle = 'rgba(10, 25, 36, 0.56)';
  context.beginPath();
  context.moveTo(x + boardSize * 0.32, y + boardSize);
  context.lineTo(x + boardSize * 0.68, y + boardSize * 0.5);
  context.lineTo(x + boardSize, y + boardSize);
  context.closePath();
  context.fill();
}

function drawGrid(
  context: CanvasRenderingContext2D,
  boardSize: number,
  gridSize: number,
  strokeStyle = 'rgba(111, 92, 70, 0.38)',
  x = 0,
  y = 0,
) {
  const cellSize = boardSize / gridSize;

  context.save();
  context.strokeStyle = strokeStyle;
  context.lineWidth = 2;

  for (let index = 1; index < gridSize; index += 1) {
    const position = index * cellSize;
    context.beginPath();
    context.moveTo(x + position, y);
    context.lineTo(x + position, y + boardSize);
    context.moveTo(x, y + position);
    context.lineTo(x + boardSize, y + position);
    context.stroke();
  }

  context.restore();
}

function drawTargetGrid(context: CanvasRenderingContext2D, boardSize: number, puzzleOffset: number, gridSize: number) {
  const cellSize = boardSize / gridSize;

  context.save();
  context.fillStyle = '#f8f3e9';

  for (let row = 0; row < gridSize; row += 1) {
    for (let col = 0; col < gridSize; col += 1) {
      context.fillRect(
        puzzleOffset + col * cellSize + 1,
        puzzleOffset + row * cellSize + 1,
        cellSize - 2,
        cellSize - 2,
      );
    }
  }

  context.restore();
  drawGrid(context, boardSize, gridSize, 'rgba(111, 92, 70, 0.48)', puzzleOffset, puzzleOffset);

  context.save();
  context.strokeStyle = 'rgba(72, 54, 38, 0.72)';
  context.lineWidth = 4;
  context.strokeRect(puzzleOffset, puzzleOffset, boardSize, boardSize);
  context.restore();
}

function drawPiece(
  context: CanvasRenderingContext2D,
  piece: PuzzlePiece,
  boardSize: number,
  puzzleOffset: number,
  image: HTMLImageElement | null,
  state: 'locked' | 'loose' | 'active',
) {
  context.save();
  context.shadowColor = 'rgba(0, 0, 0, 0.68)';
  context.shadowBlur = state === 'locked' ? 0 : state === 'active' ? 24 : 16;
  context.shadowOffsetX = state === 'locked' ? 0 : 4;
  context.shadowOffsetY = state === 'locked' ? 0 : state === 'active' ? 13 : 8;
  context.fillStyle = 'rgba(15, 23, 42, 0.2)';
  drawRoundedRect(context, piece.x, piece.y, piece.size, piece.size, PIECE_RADIUS);
  context.fill();
  context.restore();

  context.save();
  context.beginPath();
  drawRoundedRect(context, piece.x, piece.y, piece.size, piece.size, PIECE_RADIUS);
  context.clip();

  const imageX = piece.x - (piece.correctX - puzzleOffset);
  const imageY = piece.y - (piece.correctY - puzzleOffset);
  drawPuzzleImage(context, boardSize, image, imageX, imageY);
  context.restore();

  context.save();
  context.strokeStyle = state === 'locked' ? 'rgba(255, 255, 255, 0.64)' : '#ffffff';
  context.lineWidth = state === 'locked' ? 1 : 2;
  drawRoundedRect(context, piece.x, piece.y, piece.size, piece.size, PIECE_RADIUS);
  context.stroke();
  context.restore();
}

function drawRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + radius);
  context.lineTo(x + width, y + height - radius);
  context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  context.lineTo(x + radius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}

function isPointerInsidePiece(pointerX: number, pointerY: number, piece: PuzzlePiece) {
  return (
    !piece.locked &&
    pointerX >= piece.x &&
    pointerX <= piece.x + piece.size &&
    pointerY >= piece.y &&
    pointerY <= piece.y + piece.size
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
