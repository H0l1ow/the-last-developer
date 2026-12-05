// Changing avatar never changes position, path, recovered records or collision rules.
function syncAvatar() {
    let alive = avatar === 'human';
    $('avatarToggle').textContent = alive ? 'PLAYER: HUMAN' : 'PLAYER: ZOMBIE';
    $('avatarToggle').setAttribute('aria-pressed', String(alive));
    $('endVitals').textContent = alive ? 'DETECTED' : 'STILL ABSENT';
    $('endLine').textContent = alive ? 'Developer survived.' : 'Developer still dead.';
}

function selectAvatar(mode, save = true) {
    if (mode !== 'human' && mode !== 'zombie')
        return;
    gaitTime *= gaitFrequency(avatar) / gaitFrequency(mode);
    avatar = mode;
    syncAvatar();
    if (save) {
        syncProgress();
        saveGame();
    }
}

function toggleAvatar() {
    selectAvatar(avatar === 'human' ? 'zombie' : 'human');
}

$('avatarToggle').onclick = toggleAvatar;
// Intro and ending are skippable. Opening direct CV never changes recovery progress.
const worldUI = ['hud', 'labels', 'nav', 'mobile', 'scene'];

function setStage(next) {
    stage = next;
    $('intro').hidden = next !== 'intro';
    $('ending').hidden = next !== 'ending';
    for (let name of worldUI)
        $(name).inert = next !== 'play';
    keys.clear();
    path = [];
    targetTerminal = null;
    if (next === 'intro')
        $('startGame').focus({ preventScroll: true });
    if (next === 'ending')
        $('endCV').focus({ preventScroll: true });
}

let enableAudioOnCVExit = false;

function start(withSound = true, cv = false) {
    setStage('play');
    enableAudioOnCVExit = cv && withSound;
    if (cv) {
        openRecord(null, false);
    }
    else {
        audio.set(withSound);
        $('cv').focus({ preventScroll: true });
    }
}

function showEnding() {
    endingShown = true;
    setStage('ending');
    audio.finale();
}

function leaveEnding() {
    setStage('play');
    $('cv').focus({ preventScroll: true });
}

$('startGame').onclick = () => start(true);
$('skipIntro').onclick = () => start(true, true);
$('endCV').onclick = () => {
    leaveEnding();
    openRecord(null, false);
};
$('endContinue').onclick = leaveEnding;
$('endReplay').onclick = () => {
    leaveEnding();
    reset();
};
for (let id of ['intro', 'ending'])
    $(id).addEventListener(
        'keydown',
        e => {
            if (e.key !== 'Tab')
                return;
            let a = Array.from($(id).querySelectorAll('button')), i = a.indexOf(document.activeElement);
            if (e.shiftKey && i === 0) {
                e.preventDefault();
                a.at(-1).focus();
            }
            else if (!e.shiftKey && i === a.length - 1) {
                e.preventDefault();
                a[0].focus();
            }
        }
    );
$('zoomIn').onclick = () => changeZoom(.15);
$('zoomOut').onclick = () => changeZoom(-.15);
canvas.addEventListener(
    'wheel',
    e => {
        if (dialog || stage !== 'play')
            return;
        e.preventDefault();
        changeZoom(e.deltaY < 0 ? .12 : -.12);
    },
    { passive: false }
);
for (const id of ['printCV', 'endPrint'])
    $(id).onclick = printPublicCV;
window.addEventListener('pagehide', saveGame);
// A page restored from the browser back/forward cache is also a new run.
// Do not reset when a user merely switches browser tabs.
window.addEventListener(
    'pageshow',
    event => {
        if (!event.persisted)
            return;
        enableAudioOnCVExit = false;
        dialog = false;
        activeRecord = null;
        $('overlay').hidden = true;
        audio.set(false);
        reset();
        walking = false;
        setStage('intro');
    }
);
restoreGame();
syncAvatar();
syncProgress();
updateZoom();
setStage('intro');
let last = performance.now(), frameCount = 0;

function frame(now) {
    let dt = Math.min(.12, Math.max(0, (now - last) / 1000));
    last = now;
    if (canvas.clientWidth === 0 || canvas.clientHeight === 0) {
        requestAnimationFrame(frame);
        return;
    }
    clock += dt;
    resize();
    let top = Math.ceil($('hud').getBoundingClientRect().bottom + 10);
    if ($('nav').style.top !== top + 'px')
        $('nav').style.top = top + 'px';
    let steps = Math.max(1, Math.ceil(dt / .035));
    let travelled = 0, previousGaitTime = gaitTime;
    for (let j = 0; j < steps; j++) {
        let oldX = player.x, oldZ = player.z;
        move(dt / steps);
        travelled += Math.hypot(player.x - oldX, player.z - oldZ);
    }
    walking = travelled > 1e-5 && !dialog && stage === 'play';
    gaitTime += travelled / WALK_SPEED;
    gait += (Number(walking) - gait) * (1 - Math.exp(-dt * 9));
    audio.update(dt, travelled, previousGaitTime, gaitTime);
    camera(dt);
    let models = [];
    models.push({
        parts: avatar === 'human' ? humanModel : parts,
        m: partMatrices(
            M(T(player.x, groundHeight(player.x, player.z), player.z), RY(player.yaw)),
            clock,
            walking,
            gait,
            gaitTime,
            avatar
        )
    });
    for (let i = 0; i < npcs.length; i++) {
        let n = npcs[i];
        if (!overview && Math.hypot(n.x - player.x, n.z - player.z) > 21)
            continue;
        models.push({
            parts: npcParts[i % npcParts.length],
            m: partMatrices(M(T(n.x, groundHeight(n.x, n.z), n.z), M(RY(n.yaw), S(n.scale, n.scale, n.scale))), clock + i * 1.71, false)
        });
    }
    if (gl) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, 2048, 2048);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(depthP);
        gl.uniformMatrix4fv(du.uLightVP, false, lightVP);
        draw(worldGPU, id, du.uModel);
        for (let model of models)
            for (let p of model.parts)
                draw(p.gpu, model.m[p.name], du.uModel);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(.039, .059, .082, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(mainP);
        gl.uniformMatrix4fv(u.uVP, false, viewProj);
        gl.uniformMatrix4fv(u.uLightVP, false, lightVP);
        gl.uniform3fv(u.uLightDir, lightDir);
        gl.uniform1f(u.uTime, clock);
        gl.uniform1f(u.uEffects, effectsEnabled ? 1 : 0);
        gl.uniform1f(u.uTorch, torchEnabled && !overview && stage !== "intro" ? 1 : 0);
        gl.uniform3fv(u.uTorchPos, torchOrigin());
        gl.uniform3fv(u.uTorchDir, torchDirection());
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, depthTex);
        gl.uniform1i(u.uShadow, 0);
        draw(worldGPU, id, u.uModel);
        draw(ringGPU, T(player.x, groundHeight(player.x, player.z), player.z), u.uModel);
        for (let model of models)
            for (let p of model.parts)
                draw(p.gpu, model.m[p.name], u.uModel);
    }
    else
        renderCPU(models);
    drawFX();
    for (let s of sectors) {
        let p = project([s.x, 2.15, s.z]), l = labels.get(s.key);
        l.style.left = p[0] + 'px';
        l.style.top = p[1] + 'px';
        l.style.visibility = p[0] > 48 && p[0] < viewW - 48 && p[1] > 116 && p[1] < viewH - 105 ? 'visible' : 'hidden';
        l.classList.toggle('near', dist(s) < 1.75);
    }
    playerMark.setAttribute('cx', mapX(player.x));
    playerMark.setAttribute('cy', mapZ(player.z));
    let near = nearby();
    $('hint').textContent = '[ E ] RECOVER ' + near.short;
    $('hint').classList.toggle('visible', dist(near) < 1.75 && !dialog && stage === "play");
    frameCount++;
    requestAnimationFrame(frame);
}
// Export helpers exposed for automated QA and model export. No remote services or dependencies.
window.__scene = {
    parts,
    humanModel,
    humanPose,
    pose,
    get avatar() {
        return avatar;
    },
    project,
    player,
    terminal,
    route,
    free,
    get zoomLevel() {
        return zoomLevel;
    },
    get saveAvailable() {
        return saveAvailable;
    },
    get stage() {
        return stage;
    },
    get torchEnabled() {
        return torchEnabled;
    },
    get audio() {
        return audio.inspect();
    },
    get walking() {
        return walking;
    },
    sectors,
    dist,
    goTerminal,
    get recovered() {
        return Array.from(recovered);
    },
    get overview() {
        return overview;
    },
    get frameCount() {
        return frameCount;
    },
    get path() {
        return path.slice();
    },
    get triangles() {
        return staticMesh.p.length / 9;
    },
    get effectsEnabled() {
        return effectsEnabled;
    },
    get gait() {
        return gait;
    },
    get gaitTime() {
        return gaitTime;
    },
    get renderer() {
        return gl ? 'WebGL2' : 'Software 3D';
    },
    modelPreview(canvas2, mode = 'zombie') {
        let w = canvas2.width,
            h = canvas2.height,
            cc = canvas2.getContext('2d'),
            image = cc.createImageData(w, h),
            pixels = image.data,
            zbuf = new Float32Array(w * h);
        zbuf.fill(Infinity);
        for (let i = 0; i < pixels.length; i += 4) {
            pixels[i] = 18;
            pixels[i + 1] = 25;
            pixels[i + 2] = 24;
            pixels[i + 3] = 255;
        }
        if (!sw.shadow) {
            sw.shadow = new Float32Array(sw.ss * sw.ss);
            sw.shadow.fill(Infinity);
        }
        let oldShadow = sw.shadow;
        sw.shadow = new Float32Array(sw.ss * sw.ss);
        sw.shadow.fill(Infinity);
        let floor = mesh();
        shape(floor, cyl, [0, -.07, 0], [1.5, .14, 1.5], '#525b4f');
        let models = [
            { x: -1.85, yaw: .1, t: 0, walk: false },
            { x: 0, yaw: .85, t: .18, walk: true },
            { x: 1.85, yaw: 3.65, t: .55, walk: true }
        ];
        let vp = M(ortho(-3.1, 3.1, -1.47, 1.47, .1, 30), look([0, 2.5, 8], [0, 1.0, 0]));
        for (let a of models) {
            rasterMesh(floor, T(a.x, 0, 0), vp, w, h, zbuf, pixels);
            let mats = partMatrices(M(T(a.x, 0, 0), RY(a.yaw)), a.t, a.walk, null, a.t, mode);
            for (let p of (mode === 'human' ? humanModel : parts))
                rasterMesh(p.m, mats[p.name], vp, w, h, zbuf, pixels);
        }
        sw.shadow = oldShadow;
        cc.putImageData(image, 0, 0);
    }
};
requestAnimationFrame(frame);
