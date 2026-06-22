# Zigsaw

Browser jigsaw puzzle prototype built with React, TypeScript, Vite, and Canvas 2D.

## Screenshots

![Zigsaw board](docs/board.png)

![Solved puzzle](docs/solved.png)

## Tech Stack

- Node package manager: npm
- React: 19.2.7
- React DOM: 19.2.7
- TypeScript: 6.0.3
- Vite: 8.0.16
- Vite React plugin: 6.0.2
- ESLint: 10.5.0
- lucide-react: 1.21.0

## Commands

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev -- --host 0.0.0.0 --port 5179
```

Build for production:

```bash
npm run build
```

Lint:

```bash
npm run lint
```

Format files:

```bash
npm run format
```

Check formatting:

```bash
npm run format:check
```

Run the current smoke test:

```bash
npm test
```

The test command currently runs formatting checks, lint, and a production build. There is no dedicated unit or
browser test suite yet.

Preview the production build:

```bash
npm run preview -- --host 0.0.0.0 --port 4173
```

Regenerate the local image manifest manually:

```bash
npm run images:manifest
```

`npm run dev` and `npm run build` regenerate the image manifest automatically before starting.

## Browser

Development URL:

```txt
http://localhost:5179/
```

Open a specific level:

```txt
http://localhost:5179/?level=1
```

Open a specific level and difficulty:

```txt
http://localhost:5179/?level=1&difficulty=hard
```

Supported difficulty values:

```txt
easy    8x8
medium  16x16
hard    24x24
```

The visible game board grows with difficulty so pieces do not shrink into the same fixed board size.

Levels are 1-based and come from the sorted image manifest. The app updates the `level` and `difficulty` query
parameters when those dropdowns change.

## Custom Images

Put local puzzle images in:

```txt
public/puzzles/
```

Supported formats:

```txt
.jpg
.jpeg
.png
.webp
.avif
```

After adding or removing images, run:

```bash
npm run images:manifest
```

If the dev server is already running, refresh the browser after regenerating the manifest. Restarting `npm run dev` also regenerates it.

Images and the generated manifest are ignored by git:

```gitignore
public/puzzles/*
!public/puzzles/.gitkeep
```

## Image Requirements

- Use square `1024x1024` images.
- Non-square images work, but the app center-crops them to a square.
- Avoid very small images; they will look soft when split into puzzle pieces.
- Use predictable filenames to control level order:

```txt
001.jpeg
002.webp
003.png
```

The manifest assigns levels after sorting filenames alphabetically.

## License

MIT License. Copyright (c) 2026 Zobayer Hasan.
