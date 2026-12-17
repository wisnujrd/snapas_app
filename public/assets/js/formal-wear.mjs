import { FaceLandmarker, FilesetResolver } from '../vendor/mediapipe/vision_bundle.mjs';

const assets = new URL('../', import.meta.url);
// Normalized from the WebP: midpoint and span of the upper collar, and bottom of its opening.
const collars = {
    'laki-1': { x: 0.502, top: 0.44, width: 0.243, opening: 0.552 },
    'laki-2': { x: 0.498, top: 0.343, width: 0.284, opening: 0.589 },
    'wanita-2': { x: 0.504, top: 0.295, width: 0.215, opening: 0.572 }
};

let detector;

function loadDetector() {
    detector ??= FilesetResolver.forVisionTasks(new URL('vendor/mediapipe/wasm', assets).href)
        .then(files => FaceLandmarker.createFromOptions(files, {
            baseOptions: {
                modelAssetPath: new URL('vendor/mediapipe/face_landmarker.task', assets).href,
                delegate: 'CPU'
            },
            runningMode: 'IMAGE',
            numFaces: 2
        }))
        .catch(() => {
            detector = undefined;
            throw new Error('MediaPipe gagal dimuat. Periksa aset model dan WASM lokal SnaPas.');
        });
    return detector;
}

async function loadImage(src) {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
}

const faceCache = new WeakMap();
const shirtCache = new Map();

export async function prepareFormalWear(source, template) {
    const collar = collars[template];
    if (!Object.hasOwn(collars, template)) throw new Error('Template pakaian tidak tersedia.');
    if (!shirtCache.has(template)) {
        shirtCache.set(template, loadImage(new URL('img/baju/' + template + '.webp', assets).href)
            .catch(error => {
                shirtCache.delete(template);
                throw error;
            }));
    }
    const [faceDetector, shirt] = await Promise.all([loadDetector(), shirtCache.get(template)]);
    if (!faceCache.has(source)) faceCache.set(source, faceDetector.detect(source).faceLandmarks);
    const faces = faceCache.get(source);
    if (!faces.length) throw new Error('Wajah tidak terdeteksi. Gunakan pasfoto satu orang yang menghadap depan.');
    if (faces.length !== 1) throw new Error('Lebih dari satu wajah terdeteksi. Gunakan pasfoto satu orang.');

    const sourceWidth = source.naturalWidth, sourceHeight = source.naturalHeight;
    const point = index => ({
        x: faces[0][index].x * sourceWidth,
        y: faces[0][index].y * sourceHeight
    });
    const chin = point(152), left = point(234), right = point(454);
    const eyeLeft = point(33), eyeRight = point(263);
    const faceWidth = Math.hypot(right.x - left.x, right.y - left.y);
    const angle = Math.atan2(eyeRight.y - eyeLeft.y, eyeRight.x - eyeLeft.x);
    if (!Number.isFinite(faceWidth) || faceWidth < 12 || Math.abs(angle) > Math.PI / 4 || chin.y >= sourceHeight - 4) {
        throw new Error('Posisi wajah kurang sesuai. Gunakan pasfoto menghadap depan dengan bahu terlihat.');
    }
    const neckWidth = faceWidth * 0.72;
    const width = Math.max(neckWidth / collar.width, faceWidth * 3.05);
    const openingDepth = faceWidth * 0.3;
    const collarRise = faceWidth * 0.15;
    const top = collar.top * shirt.naturalHeight;
    const opening = Math.round(collar.opening * shirt.naturalHeight);
    const upperScale = Math.min(width / shirt.naturalWidth, (openingDepth + collarRise) / (opening - top));
    const torso = shirt.naturalHeight - opening;
    const bottom = (sourceHeight - chin.y) * Math.cos(angle)
        + Math.max(chin.x, sourceWidth - chin.x) * Math.abs(Math.sin(angle));
    const torsoHeight = Math.max(torso * width / shirt.naturalWidth, bottom - openingDepth);
    return function paint(canvas, transform, base = source, fill = null) {
        if (canvas.width !== sourceWidth) canvas.width = sourceWidth;
        if (canvas.height !== sourceHeight) canvas.height = sourceHeight;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (fill) {
            ctx.fillStyle = fill;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(base, 0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(chin.x, chin.y);
        ctx.rotate(angle);
        // Protect the jaw while allowing the sides of the collar to rise beside it.
        ctx.beginPath();
        const extent = sourceWidth + sourceHeight;
        ctx.moveTo(-extent, -collarRise);
        ctx.lineTo(-faceWidth * 0.28, -collarRise);
        ctx.quadraticCurveTo(0, collarRise, faceWidth * 0.28, -collarRise);
        ctx.lineTo(extent, -collarRise);
        ctx.lineTo(extent, extent);
        ctx.lineTo(-extent, extent);
        ctx.closePath();
        ctx.clip();
        if (transform) {
            const dx = transform.x * sourceWidth, dy = transform.y * sourceHeight;
            ctx.translate(dx * Math.cos(angle) + dy * Math.sin(angle), -dx * Math.sin(angle) + dy * Math.cos(angle));
            ctx.translate(0, openingDepth);
            ctx.rotate(transform.tilt * Math.PI / 180);
            ctx.scale(transform.size * transform.width, transform.size);
            ctx.translate(0, -openingDepth);
        }
        ctx.imageSmoothingQuality = 'high';
        const x = -collar.x * width;
        // Fit the opening to the neck independently of the torso so deep V templates cover the old tie.
        ctx.drawImage(shirt, 0, opening, shirt.naturalWidth, torso,
            x, openingDepth, width, torsoHeight);
        // Overlap the seam by a source row to avoid a subpixel gap between the two draws.
        ctx.drawImage(shirt, 0, 0, shirt.naturalWidth, opening + 1,
            x, openingDepth - opening * upperScale, width, (opening + 1) * upperScale);
        ctx.restore();
    };
}

export async function applyFormalWear(original, background, template) {
    const source = await loadImage(original);
    const paint = await prepareFormalWear(source, template);
    const canvas = document.createElement('canvas');
    paint(canvas, undefined, background === original ? source : await loadImage(background));
    return canvas.toDataURL('image/png');
}
