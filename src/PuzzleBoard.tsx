import { type Dispatch, type PointerEvent, type SetStateAction, useEffect, useRef, useState } from 'react';

export type EdgeShape = {
  type: -1 | 0 | 1;
  offset: number;
};

export type EdgeProfile = {
  top: EdgeShape;
  right: EdgeShape;
  bottom: EdgeShape;
  left: EdgeShape;
};

export type PuzzlePiece = {
  id: number;
  row: number;
  col: number;
  edges: EdgeProfile;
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
  onDragStart: () => void;
};

const SNAP_DISTANCE_RATIO = 0.5;
const TAB_DEPTH_RATIO = 0.22;

export function PuzzleBoard({
  playAreaSize,
  puzzleSize,
  puzzleOffset,
  gridSize,
  image,
  pieces,
  setPieces,
  onDragStart,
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
    const hitPiece = [...pieces].reverse().find((piece) => isPointerInsidePiece(pointer.x, pointer.y, piece));

    if (!hitPiece) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    onDragStart();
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
        const closeEnough = centerDistance <= piece.size * SNAP_DISTANCE_RATIO;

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
  const piecePath = createPiecePath(piece);

  context.save();
  context.shadowColor = 'rgba(0, 0, 0, 0.68)';
  context.shadowBlur = state === 'locked' ? 0 : state === 'active' ? 24 : 16;
  context.shadowOffsetX = state === 'locked' ? 0 : 4;
  context.shadowOffsetY = state === 'locked' ? 0 : state === 'active' ? 13 : 8;
  context.fillStyle = 'rgba(15, 23, 42, 0.2)';
  context.fill(piecePath);
  context.restore();

  context.save();
  context.clip(piecePath);

  const imageX = piece.x - (piece.correctX - puzzleOffset);
  const imageY = piece.y - (piece.correctY - puzzleOffset);
  drawPuzzleImage(context, boardSize, image, imageX, imageY);
  context.restore();

  context.save();
  context.strokeStyle = state === 'locked' ? 'rgba(255, 255, 255, 0.64)' : '#ffffff';
  context.lineWidth = state === 'locked' ? 1 : 2;
  context.stroke(piecePath);
  context.restore();
}

function createPiecePath(piece: PuzzlePiece) {
  const path = new Path2D();
  const { x, y, size, edges } = piece;
  const tabDepth = size * TAB_DEPTH_RATIO;

  path.moveTo(x, y);
  drawHorizontalEdge(path, x, y, size, edges.top, -tabDepth);
  drawVerticalEdge(path, x + size, y, size, edges.right, tabDepth);
  drawHorizontalEdge(path, x + size, y + size, -size, edges.bottom, tabDepth);
  drawVerticalEdge(path, x, y + size, -size, edges.left, -tabDepth);
  path.closePath();

  return path;
}

function drawHorizontalEdge(
  path: Path2D,
  startX: number,
  startY: number,
  length: number,
  edge: EdgeShape,
  outwardDepth: number,
) {
  const direction = Math.sign(length) || 1;
  const absLength = Math.abs(length);
  const endX = startX + length;

  if (edge.type === 0) {
    path.lineTo(endX, startY);
    return;
  }

  const tabDepth = outwardDepth * edge.type;
  const neckStart = pointOnEdge(startX, direction, absLength, 0.41, edge.offset);
  const shoulderStart = pointOnEdge(startX, direction, absLength, 0.35, edge.offset);
  const center = pointOnEdge(startX, direction, absLength, 0.5, edge.offset);
  const shoulderEnd = pointOnEdge(startX, direction, absLength, 0.65, edge.offset);
  const neckEnd = pointOnEdge(startX, direction, absLength, 0.59, edge.offset);

  path.lineTo(neckStart, startY);
  path.bezierCurveTo(neckStart, startY, neckStart, startY + tabDepth * 0.54, shoulderStart, startY + tabDepth * 0.72);
  path.bezierCurveTo(
    shoulderStart,
    startY + tabDepth * 1.16,
    pointOnEdge(startX, direction, absLength, 0.375, edge.offset),
    startY + tabDepth * 1.32,
    center,
    startY + tabDepth * 1.32,
  );
  path.bezierCurveTo(
    pointOnEdge(startX, direction, absLength, 0.625, edge.offset),
    startY + tabDepth * 1.32,
    shoulderEnd,
    startY + tabDepth * 1.16,
    shoulderEnd,
    startY + tabDepth * 0.72,
  );
  path.bezierCurveTo(shoulderEnd, startY + tabDepth * 0.72, neckEnd, startY + tabDepth * 0.54, neckEnd, startY);
  path.lineTo(endX, startY);
}

function drawVerticalEdge(
  path: Path2D,
  startX: number,
  startY: number,
  length: number,
  edge: EdgeShape,
  outwardDepth: number,
) {
  const direction = Math.sign(length) || 1;
  const absLength = Math.abs(length);
  const endY = startY + length;

  if (edge.type === 0) {
    path.lineTo(startX, endY);
    return;
  }

  const tabDepth = outwardDepth * edge.type;
  const neckStart = pointOnEdge(startY, direction, absLength, 0.41, edge.offset);
  const shoulderStart = pointOnEdge(startY, direction, absLength, 0.35, edge.offset);
  const center = pointOnEdge(startY, direction, absLength, 0.5, edge.offset);
  const shoulderEnd = pointOnEdge(startY, direction, absLength, 0.65, edge.offset);
  const neckEnd = pointOnEdge(startY, direction, absLength, 0.59, edge.offset);

  path.lineTo(startX, neckStart);
  path.bezierCurveTo(startX, neckStart, startX + tabDepth * 0.54, neckStart, startX + tabDepth * 0.72, shoulderStart);
  path.bezierCurveTo(
    startX + tabDepth * 1.16,
    shoulderStart,
    startX + tabDepth * 1.32,
    pointOnEdge(startY, direction, absLength, 0.375, edge.offset),
    startX + tabDepth * 1.32,
    center,
  );
  path.bezierCurveTo(
    startX + tabDepth * 1.32,
    pointOnEdge(startY, direction, absLength, 0.625, edge.offset),
    startX + tabDepth * 1.16,
    shoulderEnd,
    startX + tabDepth * 0.72,
    shoulderEnd,
  );
  path.bezierCurveTo(startX + tabDepth * 0.72, shoulderEnd, startX + tabDepth * 0.54, neckEnd, startX, neckEnd);
  path.lineTo(startX, endY);
}

function pointOnEdge(start: number, direction: number, length: number, basePosition: number, offset: number) {
  return start + direction * length * (basePosition + direction * offset);
}

function isPointerInsidePiece(pointerX: number, pointerY: number, piece: PuzzlePiece) {
  const tabDepth = piece.size * TAB_DEPTH_RATIO;

  return (
    !piece.locked &&
    pointerX >= piece.x - tabDepth &&
    pointerX <= piece.x + piece.size + tabDepth &&
    pointerY >= piece.y - tabDepth &&
    pointerY <= piece.y + piece.size + tabDepth
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
