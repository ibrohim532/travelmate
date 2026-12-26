// three.js ni public/ ga nusxalaydi (Vercel statik fayllarni faqat public/ dan beradi).
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('public/vendor/three', { recursive: true });
for (const file of ['three.module.js', 'three.core.js', '../LICENSE']) {
  copyFileSync(`node_modules/three/build/${file}`, `public/vendor/three/${file.replace('../', '')}`);
}
