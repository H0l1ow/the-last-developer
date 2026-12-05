// Screen-space light bloom and softly drifting projected fog/dust. This pass is optional.
const fxCanvas = $('atmosphere'), fx = fxCanvas.getContext('2d');
let effectsEnabled = !matchMedia('(prefers-reduced-motion: reduce)').matches;

function updateEffects() {
    $('effects').textContent = effectsEnabled ? 'FX: ON' : 'FX: OFF';
    $('effects').setAttribute('aria-pressed', String(effectsEnabled));
    if (!effectsEnabled)
        fx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
}

updateEffects();
$('effects').onclick = () => {
    effectsEnabled = !effectsEnabled;
    updateEffects();
    saveGame();
};
let fxSeed = 202;
const fr = () => {
    fxSeed = (1664525 * fxSeed + 1013904223) >>> 0;
    return fxSeed / 4294967296;
};
const motes = Array.from(
    { length: 46 },
    () => ({
        x: -19 + fr() * 38,
        z: -15 + fr() * 30,
        y: .16 + fr() * 1.7,
        phase: fr() * 6.28,
        speed: .15 + fr() * .22,
        r: .7 + fr() * 1.15
    })
);
const mist = Array.from(
    { length: 12 },
    (_, i) => ({ x: -19 + fr() * 38, z: -15 + fr() * 30, y: .12 + fr() * .4, phase: fr() * 6.28, r: 1.6 + fr() * 2.2 })
);

function drawFX() {
    let w = canvas.width, h = canvas.height;
    if (fxCanvas.width !== w || fxCanvas.height !== h) {
        fxCanvas.width = w;
        fxCanvas.height = h;
    }
    fx.clearRect(0, 0, w, h);
    if (!effectsEnabled)
        return;
    let sx = w / viewW, sy = h / viewH, scale = viewH / (halfHeight * 2) * sy;
    function glow(pos, r, rgb, alpha, flat = 1) {
        let p = project(pos), x = p[0] * sx, y = p[1] * sy, R = r * scale;
        if (!Number.isFinite(x) || R < 1)
            return;
        fx.save();
        fx.translate(x, y);
        fx.scale(1, flat);
        let grad = fx.createRadialGradient(0, 0, 0, 0, 0, R);
        grad.addColorStop(0, `rgba(${rgb},${alpha})`);
        grad.addColorStop(.28, `rgba(${rgb},${alpha * .49})`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        fx.fillStyle = grad;
        fx.fillRect(-R, -R, 2 * R, 2 * R);
        fx.restore();
    }
    fx.globalCompositeOperation = 'screen';
    for (let m of mist) {
        let X = m.x + Math.sin(clock * .13 + m.phase) * .85,
            Z = m.z + Math.cos(clock * .09 + m.phase) * .65;
        glow([X, m.y, Z], m.r, '94,124,145', .036 + .011 * Math.sin(clock * .22 + m.phase), .40);
    }
    let f = 1 - .4 * Math.pow(Math.max(0, Math.sin(clock * 2.7) * Math.sin(clock * 17)), 8);
    for (let [p, r, a] of [
        [[6.14, 3.725, -.71], 1.2, .37],
        [[-7.16, 3.725, 4.59], 1.05, .31],
        [[-6, 2.69, -.72], .72, .23],
        [[-1.7, 2.69, -.72], .88, .34 * f]
    ]) {
        glow(p, r, '255,172,78', a);
        glow(p, r * .28, '255,224,153', a * .8);
    }
    for (let s of sectors) {
        glow([s.x, 1.48, s.z + .17], .85, '99,255,158', .29);
        glow([s.x, 1.48, s.z + .17], .24, '148,255,179', .3);
    }
    for (let m of motes) {
        let p = project([
            m.x + Math.sin(clock * m.speed + m.phase) * .44,
            m.y + Math.sin(clock * .45 + m.phase) * .13,
            m.z + Math.cos(clock * .23 + m.phase) * .3
        ]);
        fx.fillStyle = `rgba(184,197,182,${.10 + .16 * (.5 + .5 * Math.sin(clock * .7 + m.phase))})`;
        fx.beginPath();
        fx.arc(p[0] * sx, p[1] * sy, m.r * sy, 0, 6.28);
        fx.fill();
    }
    fx.globalCompositeOperation = 'source-over';
}
// v0.6: flashlight is a directional cone, evaluated in world space in both renderers.
function torchOrigin() {
    let a = player.yaw;
    return [player.x + Math.sin(a) * .37, groundHeight(player.x, player.z) + 1.25, player.z + Math.cos(a) * .37];
}

function torchDirection() {
    let a = player.yaw;
    return norm([Math.sin(a), -.25, Math.cos(a)]);
}

function toggleTorch() {
    torchEnabled = !torchEnabled;
    $('torch').textContent = torchEnabled ? 'LAMP: ON' : 'LAMP: OFF';
    $('torch').setAttribute('aria-pressed', String(torchEnabled));
    audio.click();
    saveGame();
}

$('torch').onclick = toggleTorch;

function lightCPU(w, h, zbuf, pix) {
    // Invert the orthographic projection with the camera basis and visible-surface depth.
    // The beam does not cast its own shadows; hidden surfaces are excluded by the depth buffer.
    let o = torchOrigin(),
        d = torchDirection(),
        z = norm(sub(cameraEye, cameraAt)),
        xx = norm(cross([0, 1, 0], z)),
        yy = cross(z, xx),
        sx = 2 * halfWidth / w,
        sy = 2 * halfHeight / h;
    let p = project(o),
        scale = h / viewH,
        rad = Math.ceil(8 / halfHeight * h * .5),
        cx = p[0] * w / viewW,
        cy = p[1] * scale;
    let x0 = Math.max(0, Math.floor(cx - rad)),
        x1 = Math.min(w - 1, Math.ceil(cx + rad)),
        y0 = Math.max(0, Math.floor(cy - rad)),
        y1 = Math.min(h - 1, Math.ceil(cy + rad));
    for (let y = y0; y <= y1; y++) {
        let v = halfHeight - (y + .5) * sy,
            u = (x0 + .5) * sx - halfWidth,
            bx = cameraEye[0] + xx[0] * u + yy[0] * v - o[0],
            by = cameraEye[1] + xx[1] * u + yy[1] * v - o[1],
            bz = cameraEye[2] + xx[2] * u + yy[2] * v - o[2],
            i = y * w + x0;
        for (let x = x0; x <= x1; x++, i++, bx += xx[0] * sx, by += xx[1] * sx, bz += xx[2] * sx) {
            let depth = zbuf[i];
            if (!Number.isFinite(depth))
                continue;
            let q = .1 + 129.9 * depth,
                dx = bx - z[0] * q,
                dy = by - z[1] * q,
                dz = bz - z[2] * q,
                r2 = dx * dx + dy * dy + dz * dz;
            if (r2 < .01 || r2 > 64)
                continue;
            let r = Math.sqrt(r2), a = (dx * d[0] + dy * d[1] + dz * d[2]) / r;
            if (a <= .86)
                continue;
            let c = Math.min(1, (a - .86) / .105);
            c = c * c * (3 - 2 * c);
            let f = Math.min(1, Math.max(0, (8 - r) / 4));
            f = f * f * (3 - 2 * f);
            let l = c * f * 1.65 / (1 + .12 * r2), k = i * 4;
            pix[k] += l * (24 + pix[k] * .56);
            pix[k + 1] += l * (21 + pix[k + 1] * .51);
            pix[k + 2] += l * (15 + pix[k + 2] * .39);
        }
    }
}
