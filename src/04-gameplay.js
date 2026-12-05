const WALK_SPEED = 4.1;
let player = { x: .25, z: 3.58, yaw: .70 },
    keys = new Set(),
    path = [],
    targetTerminal = null,
    walking = false,
    clock = 0,
    recovered = new Set(),
    dialog = false,
    overview = false,
    activeRecord = null,
    viewProj = ident(),
    cameraAt = [0, 0, 0],
    cameraEye = [0, 0, 0],
    halfWidth = 12,
    halfHeight = 8,
    viewW = 0,
    viewH = 0;
const spawn = { ...player };
let zoomLevel = 1;
let torchEnabled = true, stage = "intro", endingPending = false, endingShown = false;
// Collision and grid routing. A* uses a quarter-meter grid and avoids diagonal corner cutting.
function groundHeight(x, z) {
    if (x > L && x < R && z > back && z < front)
        return .27;
    if (x > 7.05 && x < 8.65 && Math.abs(z) < 6.65)
        return .145;
    if (x > -8.25 && x < 3.85 && z < -.55 && z > -6.7)
        return .125;
    return .02;
}

function free(x, z) {
    if (x < worldBounds.minX + .35 || x > worldBounds.maxX - .35 || z < worldBounds.minZ + .35 || z > worldBounds.maxZ - .35)
        return false;
    return !obstacles.some(o => Math.abs(x - o.x) < o.w / 2 + .24 && Math.abs(z - o.z) < o.d / 2 + .24);
}

const step = .42,
    cols = 94,
    rows = 75,
    gx0 = -19.5,
    gz0 = -15.5,
    idx = (i, j) => j * cols + i,
    coords = k => [gx0 + (k % cols) * step, gz0 + Math.floor(k / cols) * step],
    gridFree = Array.from({ length: cols * rows }, (_, k) => free(...coords(k)));

function nearest(x, z) {
    let best = -1, dist = Infinity;
    for (let i = 0; i < gridFree.length; i++)
        if (gridFree[i]) {
            let p = coords(i), d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
            if (d < dist) {
                dist = d;
                best = i;
            }
        }
    return best;
}

function route(x, z) {
    let start = nearest(player.x, player.z), end = nearest(x, z);
    if (start < 0 || end < 0)
        return [];
    let open = [start], came = new Map(), cost = new Map([[start, 0]]), endP = coords(end);
    let h = k => Math.hypot(coords(k)[0] - endP[0], coords(k)[1] - endP[1]);
    while (open.length) {
        open.sort((a, b) => (cost.get(b) + h(b)) - (cost.get(a) + h(a)));
        let k = open.pop();
        if (k === end) {
            let res = [];
            while (k !== start) {
                res.push(coords(k));
                k = came.get(k);
            }
            return res.reverse();
        }
        let i = k % cols, j = Math.floor(k / cols);
        for (let [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
            let a = i + di, b = j + dj;
            if (a < 0 || b < 0 || a >= cols || b >= rows)
                continue;
            let n = idx(a, b);
            if (!gridFree[n] || (di && dj && (!gridFree[idx(a, j)] || !gridFree[idx(i, b)])))
                continue;
            let c = cost.get(k) + step * Math.hypot(di, dj);
            if (c < (cost.get(n) ?? Infinity)) {
                cost.set(n, c);
                came.set(n, k);
                if (!open.includes(n))
                    open.push(n);
            }
        }
    }
    return [];
}

const dist = s => Math.hypot(player.x - s.x, player.z - s.z);

function nearby() {
    return sectors.reduce((best, s) => !best || dist(s) < dist(best) ? s : best, null);
}

const labels = new Map(), navButtons = new Map();
const ns = 'http://www.w3.org/2000/svg', map = $('minimap');

function svg(tag, attrs) {
    let e = document.createElementNS(ns, tag);
    for (let [k, v] of Object.entries(attrs))
        e.setAttribute(k, v);
    map.append(e);
    return e;
}

const mapX = x => 110 + x * 5, mapZ = z => 75 + z * 4.4;
svg('rect', { x: 10, y: 4, width: 200, height: 142, fill: '#242d29', stroke: '#55635a' });
for (let x of [-10, 9.2])
    svg('path', { d: `M${mapX(x)} 5V145`, stroke: '#46534c', 'stroke-width': 10 });
for (let z of [-8.4, 8.35])
    svg('path', { d: `M10 ${mapZ(z)}H210`, stroke: '#46534c', 'stroke-width': 9 });
for (let [x, z, w, d] of [
    [-3.9, -3.65, 7.8, 5.2],
    [-15.2, -11.7, 7.6, 5.4],
    [14.5, -11, 8.2, 6],
    [14.8, .65, 8.8, 6.1],
    [-17.7, 3.5, 2.6, 2.5],
    [-.4, 13.8, 2, 2]
])
    svg(
        'rect',
        {
            x: mapX(x - w / 2),
            y: mapZ(z - d / 2),
            width: w * 5,
            height: d * 4.4,
            fill: '#646b5b',
            stroke: '#8c9280',
            'stroke-width': .5
        }
    );
const markers = new Map();
for (let s of sectors) {
    let m = svg('circle', { cx: mapX(s.x), cy: mapZ(s.z), r: 5, fill: '#9fc79c', stroke: '#182820', 'stroke-width': 1 });
    markers.set(s.key, m);
    m.style.cursor = 'pointer';
    m.addEventListener('click', () => goTerminal(s));
    let t = svg(
        'text',
        {
            x: mapX(s.x),
            y: mapZ(s.z) - 8,
            fill: '#d9e3ce',
            'font-size': 9,
            'text-anchor': 'middle',
            'font-family': 'monospace'
        }
    );
    t.textContent = s.id;
    let label = document.createElement('button');
    label.className = 'label';
    label.id = 'label-' + s.key;
    label.setAttribute('aria-label', 'Go to ' + s.name);
    label.innerHTML = '<span class="dot"></span><span></span>';
    label.lastElementChild.textContent = s.id + ' / ' + s.short;
    label.onclick = () => goTerminal(s);
    $('labels').append(label);
    labels.set(s.key, label);
    let btn = document.createElement('button');
    btn.id = 'nav-' + s.key;
    btn.textContent = s.id + ' ' + s.short;
    btn.title = s.name;
    btn.onclick = () => goTerminal(s);
    $('sectorList').append(btn);
    navButtons.set(s.key, btn);
}
const playerMark = svg('circle', { cx: 0, cy: 0, r: 3.6, fill: '#f7e1a3', stroke: '#292b1c', 'stroke-width': 1.2 });
$('toggleMap').onclick = () => {
    let b = $('navbody');
    b.hidden = !b.hidden;
    $('toggleMap').textContent = b.hidden ? '+' : '−';
    $('toggleMap').setAttribute('aria-expanded', String(!b.hidden));
};
$('zoom').onclick = () => {
    overview = !overview;
    $('zoom').textContent = overview ? 'Follow view' : 'Map view';
    $('zoom').setAttribute('aria-pressed', String(overview));
    if (typeof sw !== 'undefined')
        sw.stamp = '';
    updateZoom();
    saveGame();
};

function syncProgress() {
    let n = recovered.size, pct = Math.round(n / sectors.length * 100);
    $('percent').textContent = pct + '%';
    $('progress').style.width = pct + '%';
    $('count').textContent = `RECORDS ${String(n).padStart(2, '0')} / 06`;
    for (let s of sectors) {
        let done = recovered.has(s.key), l = labels.get(s.key);
        l.classList.toggle('done', done);
        l.lastElementChild.textContent = s.id + ' / ' + (done ? 'RECOVERED' : s.short);
        navButtons.get(s.key).classList.toggle('done', done);
        markers.get(s.key).setAttribute('fill', done ? '#d7ac6e' : '#9fc79c');
    }
    $('objective').textContent = n === 6 ? 'MEMORY RESTORED' : n ? 'Recover the remaining records' : 'Recover your professional identity';
    $('objectiveText').textContent = n === 6
        ? (avatar === 'human'
            ? '6/6 records recovered. Developer survived. Available for hire.'
            : '6/6 records recovered. Developer still dead. Available for hire.')
        : 'Select a sector from the map, or approach its green terminal.';
}

function goTerminal(s = nearby()) {
    if (dialog || stage !== "play" || !s)
        return;
    if (dist(s) < 1.75) {
        openRecord(s, true);
        return;
    }
    let points = [[s.x, s.z + 1.35], [s.x + 1.35, s.z], [s.x - 1.35, s.z], [s.x, s.z - 1.35]].filter(p => free(...p));
    let choices = points.map(p => ({ p, route: route(...p) })).filter(a => a.route.length && Math.hypot(...sub(a.route.at(-1), [s.x, s.z])) < 1.75);
    choices.sort((a, b) => a.route.length - b.route.length);
    if (!choices.length) {
        $('objectiveText').textContent = 'Route blocked. Approach the terminal manually.';
        return;
    }
    path = choices[0].route;
    targetTerminal = s;
    for (let t of sectors)
        navButtons.get(t.key).classList.toggle('active', t === s);
    $('objectiveText').textContent = 'Navigating to ' + s.name + '…';
}

function openRecord(s, recover) {
    if (recover) {
        let fresh = !recovered.has(s.key);
        recovered.add(s.key);
        syncProgress();
        if (fresh) {
            audio.record(recovered.size === sectors.length);
            if (recovered.size === sectors.length && !endingShown)
                endingPending = true;
        }
    }
    activeRecord = s;
    dialog = true;
    path = [];
    targetTerminal = null;
    keys.clear();
    for (let btn of navButtons.values())
        btn.classList.remove('active');
    $('overlay').hidden = false;
    $('recordBody').replaceChildren();
    if (s) {
        $('recordCode').textContent = 'PERSONNEL RECORD // ' + s.id;
        $('recordTitle').textContent = s.title;
        $('recordIntro').textContent = s.intro;
        recordContent(s, $('recordBody'));
        $('recordStatus').textContent = recovered.has(s.key) ? 'RECORD SUCCESSFULLY RECOVERED' : 'DIRECT RECORD ACCESS';
    }
    else {
        $('recordCode').textContent = 'UNENCRYPTED PERSONNEL DOSSIER';
        $('recordTitle').textContent = CV.name + ' — CV';
        $('recordIntro').textContent = CV.role + ' · Direct access / no exploration required';
        renderFullCV($('recordBody'));
        $('recordStatus').textContent = 'DIRECT CV ACCESS';
    }
    $('overlay').querySelector('.panel').scrollTop = 0;
    $('close').focus();
}

function closeRecord() {
    dialog = false;
    $('overlay').hidden = true;
    (activeRecord ? navButtons.get(activeRecord.key) : $('cv')).focus({ preventScroll: true });
    activeRecord = null;
    if (enableAudioOnCVExit) {
        enableAudioOnCVExit = false;
        audio.set(true);
    }
    if (endingPending) {
        endingPending = false;
        showEnding();
    }
}

function reset() {
    endingPending = false;
    endingShown = false;
    audio.reset();
    gait = 0;
    gaitTime = 0;
    Object.assign(player, spawn);
    path = [];
    targetTerminal = null;
    keys.clear();
    recovered.clear();
    syncProgress();
    for (let btn of navButtons.values())
        btn.classList.remove('active');
}

$('cv').onclick = () => openRecord(null, false);
$('reset').onclick = reset;
$('close').onclick = closeRecord;
$('return').onclick = closeRecord;
$('touchInteract').onclick = () => {
    let s = nearby();
    if (dist(s) < 1.75)
        openRecord(s, true);
    else
        goTerminal(s);
};
$('overlay').addEventListener('pointerdown', e => {
    if (e.target === $('overlay'))
        closeRecord();
});
syncProgress();
const moveKeys = new Set(['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
window.addEventListener(
    'keydown',
    e => {
        let k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (stage !== 'play') {
            if (stage === 'intro' && k === 'Enter' && !e.repeat && document.activeElement !== $('skipIntro')) {
                e.preventDefault();
                start(true);
                return;
            }
            if (k === 'Escape' && stage === 'ending') {
                leaveEnding();
                e.preventDefault();
            }
            return;
        }
        if (k === 'Escape' && dialog) {
            closeRecord();
            return;
        }
        if (dialog) {
            if (k === 'Tab') {
                const a = Array.from($('overlay').querySelectorAll('button:not(:disabled),a[href]'));
                if (e.shiftKey && document.activeElement === a[0]) {
                    e.preventDefault();
                    a.at(-1).focus();
                }
                else if (!e.shiftKey && document.activeElement === a.at(-1)) {
                    e.preventDefault();
                    a[0].focus();
                }
            }
            return;
        }
        if (k === 'v' && !e.repeat) {
            toggleAvatar();
            e.preventDefault();
            return;
        }
        if (k === 'f' && !e.repeat) {
            toggleTorch();
            e.preventDefault();
            return;
        }
        if (k === 'm' && !e.repeat) {
            audio.toggle();
            e.preventDefault();
            return;
        }
        if (moveKeys.has(k)) {
            e.preventDefault();
            keys.add(k);
            path = [];
            targetTerminal = null;
        }
        if (k === 'e' && dist(nearby()) < 1.75) {
            e.preventDefault();
            openRecord(nearby(), true);
        }
    }
);
window.addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
window.addEventListener('blur', () => keys.clear());
for (let b of document.querySelectorAll('[data-key]')) {
    b.onpointerdown = e => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        keys.add(b.dataset.key);
        path = [];
        targetTerminal = null;
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => keys.delete(b.dataset.key);
}
// Screen-relative movement: right is (+X,-Z); up is (-X,-Z).
function move(dt) {
    walking = false;
    if (dialog || stage !== "play")
        return;
    let dx = 0,
        dz = 0,
        up = keys.has('w') || keys.has('ArrowUp'),
        down = keys.has('s') || keys.has('ArrowDown'),
        left = keys.has('a') || keys.has('ArrowLeft'),
        right = keys.has('d') || keys.has('ArrowRight');
    if (up || down || left || right) {
        dx = (right ? 1 : 0) - (left ? 1 : 0) - (up ? 1 : 0) + (down ? 1 : 0);
        dz = -(right ? 1 : 0) + (left ? 1 : 0) - (up ? 1 : 0) + (down ? 1 : 0);
    }
    else if (path.length) {
        let p = path[0];
        dx = p[0] - player.x;
        dz = p[1] - player.z;
        if (Math.hypot(dx, dz) < .10) {
            path.shift();
            if (!path.length && targetTerminal) {
                let s = targetTerminal;
                targetTerminal = null;
                if (dist(s) < 1.75)
                    openRecord(s, true);
            }
            return;
        }
    }
    else if (targetTerminal) {
        let s = targetTerminal;
        targetTerminal = null;
        if (dist(s) < 1.75)
            openRecord(s, true);
        return;
    }
    let length = Math.hypot(dx, dz);
    if (length < .00001)
        return;
    let vel = Math.min(WALK_SPEED * dt, path.length ? length : Infinity),
        x = dx / length * vel,
        z = dz / length * vel;
    if (free(player.x + x, player.z + z)) {
        player.x += x;
        player.z += z;
        walking = true;
    }
    else {
        if (free(player.x + x, player.z)) {
            player.x += x;
            walking = true;
        }
        if (free(player.x, player.z + z)) {
            player.z += z;
            walking = true;
        }
    }
    if (walking) {
        let target = Math.atan2(dx, dz),
            d = Math.atan2(Math.sin(target - player.yaw), Math.cos(target - player.yaw));
        player.yaw += d * Math.min(1, dt * 13);
    }
}

function resize() {
    let dpr = gl ? Math.min(devicePixelRatio || 1, 1.75) : Math.min(1, 1120 / canvas.clientWidth, 800 / canvas.clientHeight),
        w = Math.round(canvas.clientWidth * dpr),
        h = Math.round(canvas.clientHeight * dpr);
    if (w !== canvas.width || h !== canvas.height) {
        canvas.width = w;
        canvas.height = h;
    }
    viewW = canvas.clientWidth;
    viewH = canvas.clientHeight;
}

function camera(dt) {
    const aspect = viewW / viewH, small = aspect < .9;
    halfHeight = overview ? Math.max(17, 26.8 / aspect) : small ? 10.3 : Math.max(8.7, 13.3 / aspect);
    halfHeight /= overview ? 1 : zoomLevel;
    halfWidth = halfHeight * aspect;
    let target = overview ? [0, .65, 0] : [player.x, .8, player.z];
    if (!gl) {
        target = overview ? target : [Math.round(target[0] / 3) * 3, .8, Math.round(target[2] / 3) * 3];
        cameraAt = target;
    }
    else
        cameraAt = cameraAt.map((v, i) => v + (target[i] - v) * Math.min(1, dt * 6));
    cameraEye = add(cameraAt, [28, 28, 28]);
    viewProj = M(ortho(-halfWidth, halfWidth, -halfHeight, halfHeight, .1, 130), look(cameraEye, cameraAt));
}

function project(p) {
    let c = tr(viewProj, p);
    return [(c[0] / c[3] * .5 + .5) * viewW, (.5 - c[1] / c[3] * .5) * viewH];
}

function unproject(x, y) {
    let u = (x / viewW * 2 - 1) * halfWidth, v = (1 - y / viewH * 2) * halfHeight;
    let z = norm(sub(cameraEye, cameraAt)),
        xx = norm(cross([0, 1, 0], z)),
        yy = cross(z, xx),
        origin = add(cameraAt, add(mul(xx, u), mul(yy, v))),
        t = origin[1] / z[1];
    return sub(origin, mul(z, t));
}

canvas.addEventListener(
    'pointerdown',
    e => {
        if (dialog || stage !== "play" || e.button !== 0)
            return;
        let p = unproject(e.clientX, e.clientY);
        let s = sectors.find(s => Math.hypot(p[0] - s.x, p[2] - s.z) < 1.05);
        if (s) {
            goTerminal(s);
            return;
        }
        path = route(p[0], p[2]);
        targetTerminal = null;
    }
);
// A visible marker around the player is a small geometric ring, rather than a sprite.
let ring = mesh();
for (let i = 0; i < 40; i++) {
    let a = i * 2 * Math.PI / 40, b = (i + 1) * 2 * Math.PI / 40;
    quad(
        ring,
        [Math.cos(a) * .47, .025, Math.sin(a) * .47],
        [Math.cos(b) * .47, .025, Math.sin(b) * .47],
        [Math.cos(b) * .43, .025, Math.sin(b) * .43],
        [Math.cos(a) * .43, .025, Math.sin(a) * .43],
        '#97be86',
        .55
    );
}
let ringGPU = gl ? upload(ring) : null;
if (!gl)
    document.querySelector('.corner').textContent = 'SOFTWARE 3D / DEAD DISTRICT';
