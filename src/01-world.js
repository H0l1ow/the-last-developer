const $ = id => document.getElementById(id),
    canvas = $('scene'),
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
const ctx = gl ? null : canvas.getContext('2d', { alpha: false });
if (!gl && !ctx) {
    $('error').hidden = false;
    throw new Error('No rendering context available');
}
const V = (x = 0, y = 0, z = 0) => [x, y, z],
    add = (a, b) => a.map((v, i) => v + b[i]),
    sub = (a, b) => a.map((v, i) => v - b[i]),
    mul = (a, s) => a.map(v => v * s),
    dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm = a => mul(a, 1 / (Math.hypot(...a) || 1));
const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function M(a, b) {
    let r = [];
    for (let c = 0; c < 4; c++)
        for (let row = 0; row < 4; row++) {
            r[c * 4 + row] = 0;
            for (let k = 0; k < 4; k++)
                r[c * 4 + row] += a[k * 4 + row] * b[c * 4 + k];
        }
    return r;
}

const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    S = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
    RX = a => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1],
    RY = a => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1],
    RZ = a => [Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const tr = (a, p, w = 1) => [0, 1, 2, 3].map(i => a[i] * p[0] + a[4 + i] * p[1] + a[8 + i] * p[2] + a[12 + i] * w);

function transform(p, s, r = [0, 0, 0]) {
    return M(T(...p), M(RY(r[1]), M(RX(r[0]), M(RZ(r[2]), S(...s)))));
}

function look(eye, at) {
    let z = norm(sub(eye, at)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}

function ortho(l, r, b, t, n, f) {
    return [
        2 / (r - l),
        0,
        0,
        0,
        0,
        2 / (t - b),
        0,
        0,
        0,
        0,
        -2 / (f - n),
        0,
        -(r + l) / (r - l),
        -(t + b) / (t - b),
        -(f + n) / (f - n),
        1
    ];
}

function rgb(hex) {
    return [0, 2, 4].map(i => parseInt(hex.replace('#', '').slice(i, i + 2), 16) / 255);
}

let seed = 423;
const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
};
const rr = (a, b) => a + (b - a) * rand(), pick = a => a[Math.floor(rand() * a.length)];
// Geometry uses actual three-dimensional vertices and face normals.
function mesh() {
    return { p: [], n: [], c: [], e: [] };
}

function tri(g, a, b, c, color, em = 0, shade = 1) {
    let n = norm(cross(sub(b, a), sub(c, a))),
        col = typeof color === 'string' ? rgb(color) : color;
    for (let p of [a, b, c]) {
        g.p.push(...p.slice(0, 3));
        g.n.push(...n);
        g.c.push(...mul(col, shade));
        g.e.push(em);
    }
}

function quad(g, a, b, c, d, col, em = 0) {
    tri(g, a, b, c, col, em);
    tri(g, a, c, d, col, em);
}

function append(dst, src, mat, col = null, em = null) {
    for (let i = 0; i < src.p.length; i += 9) {
        let a = tr(mat, src.p.slice(i, i + 3)).slice(0, 3),
            b = tr(mat, src.p.slice(i + 3, i + 6)).slice(0, 3),
            c = tr(mat, src.p.slice(i + 6, i + 9)).slice(0, 3);
        tri(dst, a, b, c, col || src.c.slice(i, i + 3), em ?? src.e[i / 3]);
    }
}

const cube = mesh();
{
    let a = [-0.5, -0.5, -0.5],
        b = [.5, -.5, -.5],
        c = [.5, .5, -.5],
        d = [-.5, .5, -.5],
        e = [-.5, -.5, .5],
        f = [.5, -.5, .5],
        g = [.5, .5, .5],
        h = [-.5, .5, .5];
    for (let q of [[e, f, g, h], [b, a, d, c], [a, e, h, d], [f, b, c, g], [d, h, g, c], [a, b, f, e]])
        quad(cube, ...q, '#ffffff');
}

function cylinder(n = 10, top = 1, bottom = 1) {
    let g = mesh();
    for (let i = 0; i < n; i++) {
        let a = 2 * Math.PI * i / n,
            b = 2 * Math.PI * (i + 1) / n,
            lo = [Math.cos(a) * bottom / 2, -.5, Math.sin(a) * bottom / 2],
            ln = [Math.cos(b) * bottom / 2, -.5, Math.sin(b) * bottom / 2],
            hi = [Math.cos(a) * top / 2, .5, Math.sin(a) * top / 2],
            hn = [Math.cos(b) * top / 2, .5, Math.sin(b) * top / 2];
        quad(g, lo, hi, hn, ln, '#ffffff');
        tri(g, [0, .5, 0], hn, hi, '#ffffff');
        tri(g, [0, -.5, 0], lo, ln, '#ffffff');
    }
    return g;
}

function ball(n = 10, rows = 6) {
    let g = mesh();
    function pt(i, j) {
        let t = Math.PI * j / rows, a = 2 * Math.PI * i / n;
        return [Math.sin(t) * Math.cos(a) / 2, Math.cos(t) / 2, Math.sin(t) * Math.sin(a) / 2];
    }
    for (let j = 0; j < rows; j++)
        for (let i = 0; i < n; i++) {
            let a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
            if (j > 0)
                tri(g, a, b, d, '#ffffff');
            if (j < rows - 1)
                tri(g, b, c, d, '#ffffff');
        }
    return g;
}

const cyl = cylinder(),
    cone = cylinder(7, .2, 1),
    sphere = ball(12, 8),
    staticMesh = mesh(),
    deco = mesh();
const obstacles = [];

function box(g, p, s, c, r = [0, 0, 0], e = 0) {
    append(g, cube, transform(p, s, r), c, e);
}

function shape(g, src, p, s, c, r = [0, 0, 0], e = 0) {
    append(g, src, transform(p, s, r), c, e);
}

function beam(g, a, b, w, c, depth = w) {
    let v = sub(b, a),
        l = Math.hypot(...v),
        y = norm(v),
        x = norm(cross(Math.abs(y[1]) > .98 ? [0, 0, 1] : [0, 1, 0], y)),
        z = cross(x, y),
        mid = mul(add(a, b), .5);
    append(g, cube, [...mul(x, w), 0, ...mul(y, l), 0, ...mul(z, depth), 0, ...mid, 1], c);
}

function flat(g, a, b, w, c, y = .025) {
    let d = norm([b[0] - a[0], 0, b[1] - a[1]]), n = [-d[2] * w / 2, 0, d[0] * w / 2];
    let p = [a[0], y, a[1]], q = [b[0], y, b[1]];
    quad(g, add(p, n), add(q, n), sub(q, n), sub(p, n), c);
}

function blocker(x, z, w, d) {
    obstacles.push({ x, z, w, d });
}

const C = {
    asphalt: '#4a504e',
    concrete: '#686d63',
    rust: '#795342',
    steel: '#46534f',
    black: '#222a29',
    green: '#9dc6a0'
};
let g = staticMesh;
// Cutaway base and roads.
box(g, [0, -.385, 0], [18, .63, 14], '#353d38');
box(g, [0, -.05, 0], [17.95, .09, 13.95], C.asphalt);
for (let x = -8.97; x < 8.95; x += .8)
    for (let z = -6.97; z < 6.95; z += .8) {
        let X = Math.min(8.97, x + .8), Z = Math.min(6.97, z + .8);
        quad(g, [x, 0, z], [x, 0, Z], [X, 0, Z], [X, 0, z], C.asphalt);
    }
box(g, [-2.2, .045, -3.6], [12.1, .16, 6.1], '#73766a');
box(g, [-2.2, .12, -.64], [12.1, .18, .36], '#969489');
box(g, [7.85, .055, 0], [1.6, .18, 13.9], '#777b6d');
box(g, [7.05, .12, 0], [.25, .18, 13.9], '#99998a');
for (let i = 0; i < 105; i++) {
    let x = rr(-8.8, 8.8), z = rr(-6.8, 6.8);
    if (x > -8.2 && x < 3.8 && z < -0.85 || x > 7.05)
        continue;
    let w = rr(.06, .68), d = rr(.025, .25);
    box(g, [x, .005, z], [w, .014, d], pick(['#555a55', '#414846', '#5d6058', '#373f3d']), [0, rr(0, 6.3), 0]);
}
for (let i = 0; i < 70; i++) {
    let x = rr(-8.5, 8.5), z = rr(-6.5, 6.5);
    if (x > -8.3 && x < 4 && z < -.85)
        continue;
    for (let j = 0; j < 4; j++) {
        let q = [Math.max(-8.88, Math.min(8.88, x + rr(-.48, .48))), Math.max(-6.88, Math.min(6.88, z + rr(-.45, .45)))];
        flat(g, [x, z], q, rr(.015, .04), '#292e2d', .019);
        [x, z] = q;
    }
}
for (let x = -7.8; x < 7; x += 1.75)
    box(g, [x, .022, 5.25], [.87, .022, .11], '#9c8b56', [0, rr(-.03, .03), 0]);
for (let z = -.1; z < 4.2; z += .7)
    box(g, [6.7, .025, z], [.09, .025, .42], '#a4a28c');
// Garage shell: roof partially removed, exposed rafters, broken masonry.
const garage = { x: -3.9, z: -3.65, w: 7.8, d: 5.2 };
const gx = garage.x,
    gz = garage.z,
    front = gz + garage.d / 2,
    back = gz - garage.d / 2,
    L = gx - garage.w / 2,
    R = gx + garage.w / 2;
box(g, [gx, .15, gz], [7.75, .24, 5.1], '#88897c');
// Back and side walls with concrete pillars, dark brick infill and irregular broken edges.
box(g, [gx, 1.55, back], [7.8, 2.9, .26], '#6b7065');
box(g, [L, 1.55, gz], [.3, 2.9, 5.2], '#77796c');
box(g, [R, 1.55, back + 1.05], [.3, 2.9, 2.1], '#77796c');
box(g, [R, .62, gz + .65], [.28, 1.05, 1.6], '#696d62');
for (let x of [L + .12, gx, R - .12]) {
    box(g, [x, 1.7, back + .12], [.36, 3.15, .42], '#a19f8b');
    box(g, [x, 1.69, front], [.38, 3.14, .42], '#8c8a78');
}
box(g, [gx, 3.2, front], [7.95, .48, .54], '#777b70');
box(g, [gx, 3.22, back], [8.02, .37, .45], '#646b62');
box(g, [L, 3.2, gz], [.45, .4, 5.3], '#6b7265');
for (let row = 0; row < 8; row++) {
    for (let j = 0; j < 18; j++) {
        let x = L + .25 + j * .43 + (row % 2) * .17;
        if (x > R - .2)
            continue;
        if (rand() < .21)
            box(g, [x, .35 + row * .31, back + .142], [rr(.26, .39), .265, .032], pick(['#7f695a', '#565d54', '#948373', '#62685d']));
    }
    for (let j = 0; j < 11; j++) {
        if (rand() < .25)
            box(g, [L + .16, .35 + row * .31, back + .23 + j * .44], [.035, .27, .39], pick(['#817967', '#565c53', '#978a74']));
    }
}
for (let j = 0; j < 7; j++)
    box(g, [gx - 3.5 + j * .95, 3.12, gz], [.16, .22, 5.35], '#4b5048');
// Broken roof panels only rear/left side so interior remains visible.
for (let j = 0; j < 7; j++) {
    let x = L + .45 + j * .54;
    box(g, [x, 3.51, back + 1.02], [.5, .11, 2.4], pick(['#535e58', '#65716a', '#695f51']), [0, 0, rr(-.025, .025)]);
    box(g, [x, 3.54, back + 1.02], [.045, .04, 2.42], '#7a7f6d');
}
for (let j = 0; j < 4; j++)
    box(
        g,
        [L + .42 + j * .56, 3.48, gz + .9],
        [.51, .1, 1.65],
        pick(['#626b60', '#525b53', '#6c6555']),
        [0, rr(-.045, .05), rr(-.04, .04)]
    );
// Roof torn slats, exposed reinforcement.
for (let j = 0; j < 9; j++) {
    let x = L + .3 + j * .32;
    beam(g, [x, 3.49, back + 2.18], [x + rr(-.17, .17), 3.29, back + 2.18 + rr(.25, .68)], .035, '#674d3d');
}
// Sign on front facade. Letters are built from 3D pixel blocks, not overlay.
const glyph = {
    G: ['01110', '10000', '10111', '10001', '01110'],
    A: ['01110', '10001', '11111', '10001', '10001'],
    R: ['11110', '10001', '11110', '10100', '10010'],
    E: ['11111', '10000', '11110', '10000', '11111'],
    S: ['01111', '10000', '01110', '00001', '11110'],
    C: ['01111', '10000', '10000', '10000', '01111'],
    T: ['11111', '00100', '00100', '00100', '00100'],
    '0': ['01110', '10001', '10001', '10001', '01110'],
    '2': ['11110', '00001', '01110', '10000', '11111'],
    ' ': ['00000', '00000', '00000', '00000', '00000']
};

function textBlocks(g, text, p, scale, col) {
    let ox = p[0] - (text.length * 6 - 1) * scale / 2;
    [...text].forEach((ch, j) => (glyph[ch] || glyph[' ']).forEach((row, i) => [...row].forEach((v, k) => {
        if (v === '1')
            box(g, [ox + (j * 6 + k) * scale, p[1] - i * scale, p[2]], [scale * .89, scale * .89, .022], col);
    })));
}

box(g, [gx, 3.25, front + .302], [3.55, .59, .095], '#292f2c');
textBlocks(g, 'GARAGE', [gx, 3.43, front + .36], .072, '#b7b49c');
// Workshop interiors: workbench, tool rack, shelves, lift, barrels and concrete blocks.
box(g, [-5.7, .9, back + .75], [2.25, .14, .72], '#9b7955');
for (let x of [-6.65, -4.75])
    for (let z of [back + .48, back + 1.02])
        box(g, [x, .47, z], [.12, .8, .12], '#4b5550');
box(g, [-5.7, 1.45, back + .23], [2.1, .76, .1], '#444d45');
for (let i = 0; i < 9; i++)
    box(g, [-6.55 + i * .19, 1.41 + rr(-.15, .15), back + .31], [.05, rr(.16, .4), .065], '#b3b0a1', [0, 0, rr(-.7, .7)]);
for (let i = 0; i < 5; i++)
    box(g, [-6.5 + i * .38, 1.03, back + .72], [.23, rr(.12, .22), .25], pick(['#93644b', '#59615b', '#303936']));
for (let z of [back + 1.8, back + 3.0]) {
    for (let x of [L + .28, L + .97])
        box(g, [x, 1.02, z], [.075, 1.75, .09], '#3d4b44');
    for (let y of [.36, .86, 1.36, 1.82])
        box(g, [L + .64, y, z], [.8, .085, 1.18], '#756957');
    for (let i = 0; i < 3; i++)
        box(g, [L + .63, .53 + i * .5, z + rr(-.25, .25)], [rr(.29, .55), .24, .42], pick(['#93815d', '#636f62', '#4d5550']));
}
for (let x of [-4.75, -1.85]) {
    box(g, [x, 1.36, -3.48], [.28, 2.48, .33], '#605a3f');
    box(g, [x, .22, -3.48], [.64, .15, .7], '#4a4b41');
    box(g, [x, .57, -3.1], [.22, .14, 1.22], '#ad8b45');
    box(g, [x, 2.52, -3.48], [.5, .16, .48], '#a28a52');
}
for (let x of [-4.35, -2.25])
    box(g, [x, .245, -3.2], [.14, .08, 2.3], '#9f9062');
// Broken roller shutter on the left bay.
for (let i = 0; i < 11; i++) {
    let x = L + .35 + i * .32;
    let h = rr(.65, 1.08);
    box(g, [x, 2.92 - h / 2, front - .05], [.31, h, .085], pick(['#747d71', '#626c60', '#515d55']), [0, 0, rr(-.025, .025)]);
}
for (let i = 0; i < 6; i++)
    box(g, [L + .45 + i * .33, 2.72, front + .004], [.3, .034, .023], '#929286');
// Garage light fixtures.
for (let x of [-6, -1.7]) {
    box(g, [x, 2.75, front + .25], [.66, .15, .23], '#3a443b');
    box(g, [x, 2.69, front + .33], [.48, .055, .16], '#e9b978', [0, 0, 0], .95);
}
blocker(L - .02, gz, .52, 5.3);
blocker(gx, back, 7.9, .5);
blocker(R, back + 1.05, .5, 2.1);
blocker(R, gz + .65, .5, 1.6);
for (let x of [L + .12, gx, R - .12])
    blocker(x, front, .55, .55);
blocker(-5.7, back + .75, 2.4, .85);
blocker(L + .64, back + 2.4, .95, 2.45);
for (let x of [-4.75, -1.85])
    blocker(x, -3.48, .5, .6);
// Low-poly wreck with hood, missing window, bent bumper, four wheels and separate trim.
function car(g, x, z, a, color) {
    let m = mesh();
    let dark = '#2a302e', rubber = '#242a28';
    box(m, [0, .54, 0], [1.7, .5, 3.5], color);
    box(m, [0, .83, .98], [1.68, .23, 1.32], color, [.06, 0, 0]);
    box(m, [0, .79, -1.22], [1.65, .21, .9], color);
    box(m, [0, 1.1, -.28], [1.44, .55, 1.4], '#303d3b');
    box(m, [0, 1.43, -.29], [1.39, .14, 1.36], color, [0, 0, .045]);
    for (let side of [-1, 1]) {
        for (let zz of [-.98, .49])
            beam(m, [side * .67, .83, zz + (zz > 0 ? .18 : -.14)], [side * .61, 1.39, zz + (zz > 0 ? -.08 : .13)], .09, color);
        box(m, [side * .7, 1.09, -.25], [.04, .46, .075], color);
        box(m, [side * .86, .64, -.2], [.035, .05, 1.15], '#a18a69');
        box(m, [side * .9, .86, -.05], [.085, .06, .24], '#303631');
        for (let zz of [-1.17, 1.17]) {
            shape(m, cyl, [side * .86, .37, zz], [.7, .27, .7], rubber, [0, 0, Math.PI / 2]);
            shape(m, cyl, [side * 1.005, .37, zz], [.38, .025, .38], '#686c60', [0, 0, Math.PI / 2]);
            shape(m, cyl, [side * 1.025, .37, zz], [.12, .03, .12], '#343a34', [0, 0, Math.PI / 2]);
        }
        box(m, [side * .53, .66, 1.77], [.44, .18, .045], '#b3ad82');
        box(m, [side * .56, .66, -1.77], [.32, .14, .045], '#91564b');
    }
    box(m, [0, .4, 1.82], [1.72, .13, .14], '#51564e', [0, .12, -.09]);
    box(m, [0, .67, 1.78], [.51, .17, .045], '#1f2726');
    box(m, [0, .35, -1.82], [1.67, .13, .15], '#545a51');
    for (let i = 0; i < 9; i++)
        box(
            m,
            [rr(-.73, .73), .957, rr(.48, 1.58)],
            [rr(.12, .35), .014, rr(.1, .4)],
            pick(['#90634c', '#ab7858', '#5a5848']),
            [0, rr(0, 6), 0]
        );
    box(m, [.16, 1.03, .54], [.98, .075, 1.08], color, [.24, -.04, .035]);
    append(g, m, M(T(x, 0, z), RY(a)));
    blocker(x, z, 2.45, 3.9);
}

car(g, 4.35, 2.25, -.28, '#79735b');
// Terminal and physical sign at garage entrance.
const terminal = { x: 2.55, z: -.05 };
box(g, [terminal.x, .1, terminal.z], [1.25, .19, .95], '#777b68');
box(g, [terminal.x, .54, terminal.z], [.48, .82, .39], '#536154');
box(g, [terminal.x, 1.03, terminal.z], [.95, .31, .67], '#37443a', [.1, 0, 0]);
box(g, [terminal.x, 1.46, terminal.z - .08], [.9, .63, .36], '#414f44', [-.08, 0, 0]);
box(g, [terminal.x, 1.47, terminal.z + .12], [.73, .47, .045], '#162820', [-.08, 0, 0]);
box(g, [terminal.x, 1.47, terminal.z + .15], [.64, .39, .027], '#81bf8a', [-.08, 0, 0], .9);
for (let i = 0; i < 5; i++)
    box(
        g,
        [terminal.x - .27 + (.18 + i * .06) / 2, 1.60 - i * .06, terminal.z + .171],
        [.18 + i * .06, .018, .012],
        '#304e36',
        [-.08, 0, 0]
    );
for (let i = 0; i < 5; i++)
    box(g, [terminal.x - .28 + i * .135, 1.215, terminal.z + .245], [.09, .025, .15], '#a6a99b', [.1, 0, 0]);
box(g, [terminal.x + .34, 1.17, terminal.z + .26], [.085, .04, .08], '#e0ad5e', [0, 0, 0], .8);
blocker(terminal.x, terminal.z, 1.25, 1.0);
// Fence, industrial lamps, props, trash and dead vegetation.
function barrel(x, z, c, tilt = 0) {
    shape(g, cyl, [x, .48, z], [.66, .9, .66], c, [tilt, 0, 0]);
    for (let y of [.14, .39, .73, .9])
        shape(g, cyl, [x, y, z], [.71, .045, .71], '#444d45', [tilt, 0, 0]);
    shape(g, cyl, [x, .947, z], [.59, .025, .59], '#827f68', [tilt, 0, 0]);
    blocker(x, z, .65, .65);
}

barrel(5.2, -4.9, '#876348');
barrel(6, -5.1, '#525e4c');
barrel(-.2, -5.55, '#8a6851');
barrel(-7.3, 1.12, '#666c53');
for (let i = 0; i < 3; i++) {
    let x = 4.4 + i * .77, z = -3.6;
    box(g, [x, .32, z], [.7, .6, .7], pick(['#8b7b59', '#7b6e52']));
    for (let d of [-.28, .28])
        box(g, [x + d, .32, z + .36], [.085, .61, .05], '#b2a079');
    box(g, [x, .32, z + .365], [.67, .08, .05], '#9e8d69', [0, 0, .7]);
    blocker(x, z, .73, .73);
}

function fence(x1, z1, x2, z2) {
    let length = Math.hypot(x2 - x1, z2 - z1), steps = Math.ceil(length / 1.25);
    for (let j = 0; j <= steps; j++) {
        let t = j / steps, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
        box(g, [x, .89, z], [.11, 1.78, .11], '#686d5e');
        if (j === steps)
            break;
        let q = (j + 1) / steps, X = x1 + (x2 - x1) * q, Z = z1 + (z2 - z1) * q;
        for (let y of [.28, 1.63])
            beam(g, [x, y, z], [X, y, Z], .035, '#6e7466');
        for (let k = 0; k < 5; k++) {
            let a = k / 5, b = (k + 1) / 5;
            beam(g, [x + (X - x) * a, .28, z + (Z - z) * a], [x + (X - x) * b, 1.63, z + (Z - z) * b], .018, '#585f55');
            beam(g, [x + (X - x) * a, 1.63, z + (Z - z) * a], [x + (X - x) * b, .28, z + (Z - z) * b], .018, '#585f55');
        }
    }
}

fence(3.9, -6.45, 8.55, -6.45);
fence(8.55, -6.45, 8.55, -1.5);
fence(-8.45, 3.1, -8.45, 6.55);
fence(-8.45, 6.55, -5.5, 6.55);

function lamp(x, z) {
    box(g, [x, .14, z], [.57, .28, .57], '#696f63');
    shape(g, cyl, [x, 2.0, z], [.13, 3.8, .13], '#535d53');
    beam(g, [x, 3.75, z], [x - .55, 3.85, z + .18], .13, '#5e675b');
    box(g, [x - .56, 3.83, z + .19], [.62, .16, .34], '#535b51');
    box(g, [x - .56, 3.725, z + .19], [.48, .065, .24], '#efbd76', [0, 0, 0], 1);
    blocker(x, z, .5, .5);
}

lamp(6.7, -.9);
lamp(-6.6, 4.4);

function tree(x, z, sz = 1) {
    let top = [x + .18 * sz, 2.25 * sz, z - .08 * sz];
    beam(g, [x, 0, z], top, .22 * sz, '#575547');
    for (let j = 0; j < 5; j++) {
        let a = j * 2.4,
            b = [x + .15 * sz, rr(1.05, 1.9) * sz, z],
            p = [b[0] + Math.cos(a) * rr(.55, .95) * sz, b[1] + rr(.5, .9) * sz, b[2] + Math.sin(a) * .75 * sz];
        beam(g, b, p, .09 * sz, '#666151');
        beam(g, p, [p[0] + Math.cos(a + .6) * .35 * sz, p[1] + .35 * sz, p[2] + Math.sin(a + .6) * .38 * sz], .045 * sz, '#666151');
    }
    for (let i = 0; i < 5; i++) {
        let a = i * 1.26;
        beam(g, [x, .13, z], [x + Math.cos(a) * .48 * sz, .03, z + Math.sin(a) * .48 * sz], .10 * sz, '#635e4b');
    }
    blocker(x, z, .4, .4);
}

tree(7.9, 5.4, 1.15);
tree(-7.95, -.2, .8);
// Debris clustered along walls and edges.
for (let i = 0; i < 135; i++) {
    let x = rr(-8.3, 8.3), z = rr(-6.5, 6.5);
    if (!(x < -6.8 || z < -5.3 || x > 7.25 || z > 6.05 || z < -.5 && z > -1.2 && x < .4))
        continue;
    let h = rr(.04, .2), s = rr(.12, .45);
    box(
        g,
        [x, h / 2 + .03, z],
        [s, h, rr(.12, .37)],
        pick(['#777a6d', '#676e62', '#8c8774', '#6e5c4d']),
        [rr(-.35, .35), rr(0, 6.3), rr(-.3, .3)]
    );
}
for (let i = 0; i < 180; i++) {
    let x = rr(-8.8, 8.8), z = rr(-6.7, 6.7);
    if (!(x > 7.2 || x < -8 || z > 6.0 || z < -6.1 || rand() < .035))
        continue;
    for (let k = 0; k < 3; k++) {
        let h = rr(.08, .27), a = rr(0, 6.28), base = [x + rr(-.14, .14), .045, z + rr(-.14, .14)];
        beam(
            g,
            base,
            [base[0] + Math.cos(a) * h * .55, h, base[2] + Math.sin(a) * h * .55],
            rr(.015, .035),
            pick(['#777c4c', '#656b44', '#8d8655'])
        );
    }
}
// Hazard barricade at edge of world.
for (let x of [-4.8, -3.4]) {
    box(g, [x, .32, 6.35], [.12, .64, .15], '#555d52');
    box(g, [x, .07, 6.35], [.52, .14, .42], '#74796d');
}
box(g, [-4.1, .54, 6.35], [1.8, .34, .12], '#9e8d57');
for (let i = 0; i < 5; i++)
    box(g, [-4.79 + i * .34, .54, 6.422], [.16, .33, .025], '#454b42', [0, 0, -.42]);
// A few environmental cables and warning markers.
for (let i = 0; i < 7; i++)
    beam(
        g,
        [terminal.x - .2 + i * .14, .035, terminal.z - .48],
        [terminal.x - .06 + i * .14, .035, terminal.z - .62],
        .026,
        '#383d32'
    );
box(g, [5.8, .04, -1.7], [.61, .045, .58], '#776b4d', [0, .4, 0]);
// Nightfall environment pass: layered surface decals, deteriorating masonry, industrial clutter.
// Thin polygonal patches remain real geometry so both renderers share the same world.
function patch(x, z, y, rx, rz, col, n = 12) {
    let points = [];
    for (let i = 0; i < n; i++) {
        let a = i * 6.2831853 / n, r = rr(.73, 1.12);
        points.push([x + Math.cos(a) * rx * r, y, z + Math.sin(a) * rz * r]);
    }
    for (let i = 0; i < n; i++)
        tri(g, [x, y, z], points[(i + 1) % n], points[i], col);
}

for (let [x, z, rx, rz] of [
    [4.2, 2.4, 1.2, 1.8],
    [5.3, 1.0, .62, .48],
    [-2.65, -2.0, .75, .52],
    [-5.7, -4.0, .85, .66],
    [-4.7, 1.9, .56, .45],
    [1.0, 4.7, .74, .28]
]) {
    let y = (x > L && x < R && z > back && z < front) ? .276 : .026;
    patch(x, z, y, rx, rz, '#303a39');
    patch(x + .07, z - .05, y + .002, rx * .74, rz * .72, '#263232');
    patch(x - .09, z + .12, y + .004, rx * .45, rz * .32, '#354442');
}
// Standing water and reflective surface fragments at the edge of the road.
for (let [x, z, rx, rz] of [[6.2, 3.8, .74, .43], [-6.3, 4.9, .53, .27], [.85, 5.55, .65, .25], [4.3, -1.7, .44, .28]]) {
    patch(x, z, .029, rx, rz, '#303e40');
    for (let j = 0; j < 4; j++) {
        let Z = z + rr(-rz * .6, rz * .6);
        flat(g, [x - rx * .33, Z], [x + rr(.12, .42) * rx, Z], .015, pick(['#65706c', '#5a6e71', '#7b6f53']), .033);
    }
}
// Peeling paint, exposed blocks, damp streaks on the outside of the right-hand wall.
for (let i = 0; i < 46; i++) {
    let z = rr(back + .08, back + 2.03), y = rr(.32, 2.82);
    box(
        g,
        [R + .157, y, z],
        [.017, rr(.07, .38), rr(.13, .46)],
        pick(['#5c655d', '#666a5e', '#857568', '#77685c', '#565f57']),
        [rr(-.025, .025), 0, 0]
    );
}
for (let i = 0; i < 16; i++) {
    let z = back + .15 + i * .118, h = rr(.19, .62);
    box(g, [R + .17, .22 + h / 2, z], [.019, h, .10], pick(['#49594e', '#56644f', '#5b6452']));
}
// Concrete expansion joints, chipped slab edges, and detached bricks.
for (let x = L + .72; x < R - .4; x += 1.46)
    flat(g, [x, back + .4], [x, front - .22], .017, '#4e5852', .273);
for (let z = back + 1.05; z < front - .2; z += 1.27)
    flat(g, [L + .28, z], [R - .2, z], .017, '#4e5852', .273);
for (let i = 0; i < 19; i++) {
    let x = R + rr(.2, .8), z = rr(back + .15, back + 2.13);
    box(
        g,
        [x, .14 + rr(.03, .07), z],
        [rr(.12, .26), rr(.08, .14), rr(.18, .33)],
        pick(['#6e6a5a', '#847365', '#565b54']),
        [rr(-.35, .35), rr(0, 6.28), rr(-.3, .3)]
    );
}
// Power conduit, vent, warning placard, and broken pallet on the garage's visible wall.
for (let j = 0; j < 3; j++)
    beam(g, [R + .19, .42 + j * .12, back + .2], [R + .19, .42 + j * .12, back + 1.94], .028, '#544d41');
box(g, [R + .182, 2.02, back + 1.05], [.075, .51, .73], '#3e4a46');
for (let j = 0; j < 6; j++)
    box(g, [R + .231, 1.82 + j * .076, back + 1.05], [.028, .028, .66], '#808678');
box(g, [R + .188, 1.29, back + 1.62], [.035, .52, .45], '#564a36');
box(g, [R + .211, 1.29, back + 1.62], [.013, .42, .35], '#b49a5e');
for (let j = 0; j < 4; j++)
    box(g, [R + .223, 1.14 + j * .09, back + 1.62], [.01, .026, .26], '#514b38');
for (let j = 0; j < 5; j++)
    box(g, [5.7 + j * .14, .065, -2.55], [.115, .10, .95], '#75654e', [0, .12, rr(-.07, .07)]);
for (let z of [-2.9, -2.24])
    box(g, [6.0, .025, z], [.78, .07, .13], '#4b4c42');
// Rusting drainage grate, exposed cables and tire marks.
box(g, [1.05, .015, 2.46], [.82, .028, .55], '#3a4541');
for (let j = 0; j < 8; j++)
    box(g, [.72 + j * .095, .034, 2.46], [.04, .013, .49], '#666a59');
for (let j = 0; j < 10; j++) {
    let t = j / 10,
        a = [terminal.x - .5 - t * .8, .043, terminal.z + .2 + t * .9],
        b = [terminal.x - .5 - (t + .1) * .8, .043, terminal.z + .2 + (t + .1) * .9];
    beam(g, a, b, .027, '#2a3330');
}
for (let i = 0; i < 13; i++) {
    let z = 3.35 + i * .115, x = 3.68 - i * .037;
    for (let d of [0, 1.13])
        flat(g, [x + d, z], [x + d - .04, z + .091], .085, '#343c39', .021);
}
// Dead District: continuous ground and five additional distinct 3D sectors.
const worldBounds = { minX: -20, maxX: 20, minZ: -16, maxZ: 16 };
const sectors = [
    ['01', 'profile', 'Radio Tower', 1.9, 12.1],
    ['02', 'experience', 'Abandoned Garage', terminal.x, terminal.z],
    ['03', 'skills', 'Research Lab', 12.9, -4.6],
    ['04', 'projects', 'Command Bunker', 13.9, 6.4],
    ['05', 'education', 'Lost Archive', -14.8, -5.5],
    ['06', 'contact', 'Quarantine Gate', -13.6, 7.0]
].map(([id, key, name, x, z]) => ({ id, key, name, x, z, ...CV.records[key] }));
// Continuous surface, existing garage pavement overlays this foundation.
box(g, [0, -.415, 0], [40, .7, 32], '#353d38');
for (let x = -20; x < 20; x += 2)
    for (let z = -16; z < 16; z += 2) {
        if (x >= -9 && x + 2 <= 9 && z >= -7 && z + 2 <= 7)
            continue;
        quad(g, [x, -.013, z], [x, -.013, z + 2], [x + 2, -.013, z + 2], [x + 2, -.013, z], pick(['#4b514c', '#4d534e', '#4c524d']));
    }
// Roads connect the sectors through a central crossroads.
for (let [x, z, w, d] of [[0, 8.35, 39.6, 2.1], [-10, 0, 2.35, 29], [9.2, 0, 2.25, 29], [0, -8.4, 39.6, 2.1]])
    box(g, [x, .006, z], [w, .025, d], '#414946');
for (let z = -13; z <= 14; z += 1.65)
    for (let x of [-10, 9.2])
        box(g, [x, .026, z], [.09, .018, .8], '#938657');
for (let x = -18; x <= 18; x += 1.75)
    for (let z of [8.35, -8.4])
        box(g, [x, .026, z], [.85, .018, .09], '#938657');
// Weathering and sparse debris across the new streets.
for (let i = 0; i < 220; i++) {
    let x = rr(-19.7, 19.7), z = rr(-15.7, 15.7);
    if (Math.abs(x) < 9 && Math.abs(z) < 7.1)
        continue;
    let X = x + rr(-.5, .5), Z = z + rr(-.5, .5);
    flat(g, [x, z], [X, Z], rr(.013, .036), '#2d3634', .025);
    if (i % 3 === 0)
        patch(x, z, .024, rr(.08, .38), rr(.06, .27), '#3b4540', 5);
}

function slab(x, z, w, d) {
    box(g, [x, .025, z], [w, .08, d], '#6c7065');
    for (let i = 0; i < 4; i++) {
        let X = x - w / 2 + .15 + i * (w - .3) / 3;
        flat(g, [X, z - d / 2 + .1], [X, z + d / 2 - .1], .017, '#4e5850', .068);
    }
}

function wall(x, z, w, d, h = 2.6, c = '#6c7369') {
    box(g, [x, h / 2 + .05, z], [w, h, d], c);
    blocker(x, z, w + .08, d + .08);
    if (w > d) {
        for (let i = 0; i < Math.floor(w * 1.6); i++) {
            let X = x - w / 2 + .28 + i * .58, y = rr(.3, h - .15);
            box(g, [X, y, z + d / 2 + .016], [rr(.24, .5), rr(.11, .35), .025], pick(['#797668', '#59645a', '#827464']));
        }
    }
}

function ruin(x, z, w, d, kind) {
    slab(x, z, w, d);
    let back = z - d / 2 + .13, L = x - w / 2 + .13, R = x + w / 2 - .13, front = z + d / 2 - .13;
    wall(x, back, w, .28, 2.9);
    wall(L, z, .28, d, 2.45);
    wall(R, back + .85, .25, 1.7, 1.9);
    for (let X of [L, R]) {
        box(g, [X, 1.38, front], [.36, 2.65, .36], '#818578');
        blocker(X, front, .4, .4);
    }
    box(g, [x, 2.85, front], [w, .28, .35], '#636e64');
    for (let i = 0; i < 4; i++) {
        let X = x - w / 2 + .45 + i * (w - .9) / 3;
        box(g, [X, 2.85, z], [.13, .14, d], '#474e47');
    }
    for (let i = 0; i < 3; i++)
        box(
            g,
            [L + .38 + i * .48, 2.98, back + .65],
            [.46, .1, 1.55],
            pick(['#59675e', '#666c5f', '#72695a']),
            [0, 0, rr(-.045, .045)]
        );
    box(g, [x, 2.85, front + .2], [Math.min(w - 1, 3.1), .43, .075], '#283732');
    for (let i = 0; i < 5; i++)
        box(g, [x - 1.0 + i * .43, 2.86, front + .25], [.24, .07, .02], kind === 'lab' ? '#86b29a' : '#bdad78', [0, 0, 0], .18);
    for (let j = 0; j < 12; j++) {
        let X = x + rr(-w * .45, w * .45), Z = back + rr(.25, .55);
        box(
            g,
            [X, .13, Z],
            [rr(.14, .37), rr(.09, .2), rr(.12, .29)],
            pick(['#77796c', '#656b60', '#8c7966']),
            [0, rr(0, 6.3), rr(-.2, .2)]
        );
    }
}

function consoleAt(s) {
    let x = s.x, z = s.z;
    box(g, [x, .1, z], [1.16, .19, .95], '#777b68');
    box(g, [x, .54, z], [.48, .82, .39], '#536154');
    box(g, [x, 1.04, z], [.95, .31, .67], '#37443a', [.1, 0, 0]);
    box(g, [x, 1.46, z - .08], [.9, .63, .36], '#414f44', [-.08, 0, 0]);
    box(g, [x, 1.47, z + .12], [.73, .47, .045], '#162820', [-.08, 0, 0]);
    box(g, [x, 1.47, z + .15], [.64, .39, .027], '#81bf8a', [-.08, 0, 0], .9);
    for (let i = 0; i < 5; i++) {
        box(g, [x - .26 + i * .04, 1.61 - i * .064, z + .174], [.25 + i * .045, .015, .013], '#304e36');
        box(g, [x - .27 + i * .135, 1.215, z + .245], [.09, .025, .15], '#a6a99b');
    }
    box(g, [x + .32, 1.17, z + .26], [.085, .04, .08], '#e0ad5e', [0, 0, 0], .8);
    blocker(x, z, 1.16, .98);
}

for (let s of sectors)
    if (s.key !== 'experience')
        consoleAt(s);
// Quarantine gate: booth, checkpoint barrier, warning boards and cones.
slab(-15.6, 3.4, 6.4, 4.7);
wall(-17.7, 2.4, 2.6, .25, 2.2);
wall(-18.9, 3.5, .24, 2.45, 2.2);
wall(-16.5, 2.95, .24, 1.3, 1.4);
box(g, [-17.7, 2.35, 3.5], [2.65, .17, 2.55], '#646d61');
box(g, [-17.7, 1.45, 4.72], [2.45, .64, .14], '#293c38');
box(g, [-17.7, 1.47, 4.81], [1.86, .42, .04], '#647d71');
box(g, [-17.7, .45, 4.73], [2.55, .9, .16], '#747d6d');
blocker(-17.7, 3.5, 2.65, 2.55);
for (let x of [-15.5, -11.6]) {
    box(g, [x, .78, 3.7], [.24, 1.48, .3], '#73766a');
    blocker(x, 3.7, .35, .35);
}
beam(g, [-15.5, 1.1, 3.7], [-12.6, 2.26, 3.7], .15, '#bbad70');
for (let i = 0; i < 5; i++)
    box(g, [-15.35 + i * .55, 1.16 + i * .22, 3.8], [.23, .12, .04], '#3e4943', [0, 0, .37]);
for (let x of [-16.0, -12.1]) {
    shape(g, cone, [x, .24, 5.25], [.43, .48, .43], '#a06b41');
    box(g, [x, .04, 5.25], [.44, .08, .44], '#444a41');
}
;
fence(-19.4, 1, -19.4, 7.8);
fence(-19.4, 1, -16.9, 1);
lamp(-12.2, 2.4);
// Lost Archive: open-roof archive with damaged shelving, files and scattered papers.
ruin(-15.2, -11.7, 7.6, 5.4, 'archive');
for (let x of [-17.8, -15.8, -13.8]) {
    for (let side of [-.66, .66])
        for (let z of [-12.9, -11.7])
            box(g, [x + side, 1.02, z], [.085, 1.92, .1], '#49584f');
    for (let y of [.35, .92, 1.49]) {
        box(g, [x, y, -12.3], [1.55, .1, 1.3], '#7c7562');
        for (let i = 0; i < 5; i++)
            box(
                g,
                [x - .58 + i * .26, y + .24, -11.9],
                [.16, rr(.25, .39), .42],
                pick(['#776b57', '#94886f', '#54675f', '#a0997f']),
                [0, 0, rr(-.13, .13)]
            );
    }
    blocker(x, -12.3, 1.58, 1.35);
}
for (let i = 0; i < 15; i++)
    box(
        g,
        [-17.4 + rr(0, 4.3), .084, -10.0 + rr(-.5, .55)],
        [.24, .018, .31],
        pick(['#9f9b86', '#b2aa90', '#7e8070']),
        [0, rr(0, 6.3), 0]
    );
lamp(-13.1, -8.95);
tree(-19.1, -13.7, .85);
// Research lab: racks, damaged electronics, experiment tanks and cables.
ruin(14.5, -11.0, 8.2, 6, 'lab');
for (let x of [11.7, 13.2, 14.7]) {
    box(g, [x, 1.06, -12.9], [.87, 1.96, .79], '#414e4c');
    for (let y = .32; y < 1.91; y += .23) {
        box(g, [x, y, -12.48], [.72, .15, .035], '#273734');
        for (let i = 0; i < 3; i++)
            box(g, [x - .25 + i * .12, y, -12.455], [.045, .045, .02], i === 0 ? '#99cb91' : '#6d8b7c', [0, 0, 0], i === 0 ? .85 : .22);
    }
    blocker(x, -12.9, .92, .82);
}
for (let x of [16.4, 17.4]) {
    shape(g, cyl, [x, .85, -11.75], [.79, 1.5, .79], '#56746c');
    shape(g, cyl, [x, .14, -11.75], [.93, .19, .93], '#57655d');
    shape(g, cyl, [x, 1.61, -11.75], [.93, .18, .93], '#718375');
    for (let y of [.39, 1.34])
        shape(g, cyl, [x, y, -11.75], [.83, .08, .83], '#a8b99a');
    blocker(x, -11.75, .9, .9);
}
for (let i = 0; i < 7; i++)
    beam(g, [11.7 + i * .42, .09, -12.4], [12.5 + i * .38, .09, -9.6], .025, '#333b37');
lamp(17.7, -6.8);
barrel(11.5, -7.2, '#76683f');
// Command bunker: low reinforced structure, communications desk and crates.
slab(14.8, .65, 8.8, 6.1);
wall(14.8, -2.25, 8.7, .65, 1.95, '#74786a');
wall(10.75, .65, .6, 6.0, 1.7, '#6d7365');
wall(18.9, -.85, .6, 3.1, 1.65, '#6d7365');
box(g, [14.8, 2.02, -1.7], [8.65, .22, 1.65], '#575f54');
for (let x of [11.8, 13.8, 15.8, 17.8]) {
    box(g, [x, 1.1, -1.88], [.94, .18, .055], '#2d3833');
    box(g, [x, .62, -.52], [1.25, 1.13, .87], '#626c59');
    box(g, [x, 1.34, -.83], [1.16, .49, .28], '#46544b');
    box(g, [x, 1.35, -.66], [.98, .34, .03], '#6f9c82', [0, 0, 0], .49);
    blocker(x, -.52, 1.25, .87);
}
for (let x of [12, 16.9, 17.9]) {
    box(g, [x, .39, 2.85], [.95, .7, .84], '#71694e');
    for (let d of [-.35, .35])
        box(g, [x + d, .39, 3.29], [.08, .7, .06], '#9c8b60');
    blocker(x, 2.85, .95, .84);
}
lamp(17.8, 5.2);
fence(19.45, -1, 19.45, 6.2);
// Radio tower: lattice mast, dish, cable generator, antenna warning lights.
slab(1.0, 13.9, 7.2, 3.7);
for (let dx of [-.9, .9])
    for (let dz of [-.9, .9]) {
        let a = [-.4 + dx, .1, 13.8 + dz], b = [-.4 + dx * .38, 5.7, 13.8 + dz * .38];
        beam(g, a, b, .12, '#858374');
        blocker(a[0], a[2], .42, .42);
    }
for (let y of [.55, 1.8, 3.0, 4.2, 5.45]) {
    let r = .9 * (1 - y / 8);
    for (let side of [-1, 1]) {
        beam(g, [-.4 - r, y, 13.8 + side * r], [-.4 + r, y, 13.8 + side * r], .075, '#776f59');
        beam(g, [-.4 + side * r, y, 13.8 - r], [-.4 + side * r, y, 13.8 + r], .075, '#776f59');
        if (y < 5) {
            beam(g, [-.4 - r, y, 13.8 + side * r], [-.4 + r * .82, y + 1.15, 13.8 + side * r * .82], .06, '#6a7160');
            beam(g, [-.4 + side * r, y, 13.8 - r], [-.4 + side * r * .82, y + 1.15, 13.8 + r * .82], .06, '#6a7160');
        }
    }
}
shape(g, cyl, [-.4, 5.85, 13.8], [.15, .85, .15], '#859080');
shape(g, sphere, [-.4, 6.34, 13.8], [.19, .18, .19], '#d77b57', [0, 0, 0], 1);
shape(g, cyl, [.38, 4.5, 13.75], [1.12, .15, 1.12], '#8a8b7b', [1.1, 0, .7]);
box(g, [3.55, .55, 14.05], [1.3, .95, .92], '#888052');
box(g, [3.55, .61, 14.53], [1.1, .65, .05], '#36473e');
for (let i = 0; i < 6; i++)
    box(g, [3.55, .38 + i * .09, 14.57], [.92, .028, .025], '#778475');
blocker(3.55, 14.05, 1.3, .92);
lamp(5.5, 12.7);
tree(-3.1, 14.2, 1.1);
barrel(4.7, 14.3, '#765c45');
// Additional street props: wrecks and broken barriers are outside terminal approaches.
car(g, -14.5, -.4, .25, '#776854');
car(g, 13.9, 10.8, -.25, '#656e62');
tree(-18.4, 10.6, 1.0);
tree(18.2, 13.6, .9);
barrel(-18.1, 8.2, '#77654c');
barrel(17.5, 8.5, '#786348');
lamp(-7.3, 10.5);
lamp(7.7, -12.5);
const extraLamps = sectors.filter(s => s.key !== 'experience').map(s => [[s.x, 1.45, s.z + .38], [.30, 1, .56], 2.3]);
// v0.7: peripheral derelict vehicles, shipping containers and ruined facades.
car(g, -15.7, 12.5, .20, '#625f55');
blocker(-15.7, 12.5, 2.4, 3.8);
car(g, 15.7, 13.3, -.24, '#514f45');
blocker(15.7, 13.3, 2.5, 3.8);

function containerAt(x, z, color) {
    box(g, [x, 1.10, z], [3.6, 2.15, 1.65], color);
    for (let i = 0; i < 14; i++) {
        let X = x - 1.65 + i * .25;
        box(g, [X, 1.08, z + .843], [.045, 1.97, .055], '#656757');
        box(g, [X, 2.19, z], [.045, .04, 1.64], '#656757');
    }
    for (let Z of [-.84, .84])
        for (let y of [.12, 2.13])
            box(g, [x, y, z + Z], [3.62, .11, .08], '#8a8067');
    for (let i = 0; i < 7; i++)
        box(g, [x - 1.2 + i * .34, .45 + (i % 3) * .46, z + .88], [.17, .19, .015], '#78533d');
    blocker(x, z, 3.65, 1.72);
}

containerAt(-4.1, -13.5, '#5d655b');
containerAt(3.0, -13.5, '#786954');
wall(5.5, 14.8, 3.3, .28, 1.45, '#64675d');
for (let i = 0; i < 5; i++)
    box(g, [4.1 + i * .56, 1.52 + (i % 2) * .14, 14.8], [.45, .32, .28], '#71756a');
for (let [x, z] of [[-18, 11], [17, 11], [-6, -14], [5, -14]]) {
    barrel(x, z, '#795a45');
    blocker(x, z, .55, .55);
}
