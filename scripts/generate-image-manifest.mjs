import { readdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const imageDirectory = join(process.cwd(), 'public', 'puzzles');
const manifestPath = join(imageDirectory, 'manifest.json');
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

const files = await readdir(imageDirectory, { withFileTypes: true });
const images = files
  .filter((file) => file.isFile() && imageExtensions.has(extname(file.name).toLowerCase()))
  .map((file) => file.name)
  .sort((first, second) => first.localeCompare(second))
  .map((fileName, index) => ({
    level: index + 1,
    name: fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
    path: `/puzzles/${fileName}`,
  }));

await writeFile(manifestPath, `${JSON.stringify(images, null, 2)}\n`);

console.log(`Wrote ${images.length} image${images.length === 1 ? '' : 's'} to ${manifestPath}`);
