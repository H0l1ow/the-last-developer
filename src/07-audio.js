// All sound is original procedural synthesis. No downloads or sampled voices/music.
const audio = (() => {
    let ac = null,
        master = null,
        bed = null,
        wind = null,
        noise = null,
        enabled = false,
        epoch = 0,
        steps = 0,
        groans = 0,
        records = 0,
        sparks = 0,
        growlAt = 0,
        sparkAt = 0,
        hidden = document.hidden,
        lastError = '';
    let voices = [], lastStep = null;
    const footBuffers = new Map();
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    function note(t = '') {
        lastError = t;
        $('audioNote').textContent = t;
    }
    function ui() {
        $('sound').textContent = enabled ? 'SND: ON' : 'SND: OFF';
        $('sound').setAttribute('aria-pressed', String(enabled));
    }
    function gain(v) {
        let g = ac.createGain();
        g.gain.value = v;
        return g;
    }
    function filter(type, f, q = .7) {
        let n = ac.createBiquadFilter();
        n.type = type;
        n.frequency.value = f;
        n.Q.value = q;
        return n;
    }
    function osc(type, f) {
        let n = ac.createOscillator();
        n.type = type;
        n.frequency.value = f;
        return n;
    }
    function noiseSource(loop = false) {
        let s = ac.createBufferSource();
        s.buffer = noise;
        s.loop = loop;
        return s;
    }
    function spatial(bus, x, z) {
        let dx = x - player.x,
            dz = z - player.z,
            r = Math.hypot(dx, dz),
            pan = clamp((dx - dz) / Math.max(2, r * Math.sqrt(2)), -1, 1);
        if (ac.createStereoPanner) {
            let p = ac.createStereoPanner();
            p.pan.value = pan;
            bus.connect(p);
            p.connect(master);
        }
        else
            bus.connect(master);
        return 1 / (1 + .23 * r * r);
    }
    function init() {
        if (ac)
            return;
        let C = window.AudioContext || window.webkitAudioContext;
        if (!C)
            throw Error('Web Audio unavailable');
        ac = new C();
        master = gain(0);
        let limiter = ac.createDynamicsCompressor();
        limiter.threshold.value = -16;
        limiter.ratio.value = 5;
        master.connect(limiter);
        limiter.connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
        let samples = noise.getChannelData(0), seed = 106;
        for (let i = 0; i < samples.length; i++) {
            seed = (1664525 * seed + 1013904223) >>> 0;
            samples[i] = seed / 2147483648 - 1;
        }
        bed = gain(.075);
        bed.connect(master);
        let lo = osc('sine', 43), mid = osc('sine', 65.1), mg = gain(.28);
        lo.connect(bed);
        mid.connect(mg);
        mg.connect(bed);
        lo.start();
        mid.start();
        let src = noiseSource(true), f = filter('lowpass', 390, .45);
        wind = gain(.15);
        src.connect(f);
        f.connect(wind);
        wind.connect(master);
        src.start();
        let lfo = osc('sine', .13), lg = gain(.038);
        lfo.connect(lg);
        lg.connect(wind.gain);
        lfo.start();
        voices = [lo, mid, src, lfo];
    }
    function ramp(v) {
        if (!ac)
            return;
        let t = ac.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setTargetAtTime(v, t, .035);
    }
    async function set(on) {
        let serial = ++epoch;
        if (!on) {
            enabled = false;
            ui();
            ramp(0);
            note();
            return false;
        }
        try {
            init();
            await ac.resume();
            if (serial !== epoch)
                return false;
            if (ac.state !== 'running')
                throw Error('Audio could not start');
            enabled = true;
            note();
            ui();
            ramp(document.hidden ? 0 : .65);
            return true;
        }
        catch (e) {
            if (serial === epoch) {
                enabled = false;
                ui();
                note('Sound unavailable. Explore silently.');
            }
            return false;
        }
    }
    function toggle() {
        return set(!enabled);
    }
    function can() {
        return enabled && ac && ac.state === 'running' && !document.hidden;
    }
    function burst({ duration = .2, frequency = 350, kind = 'bandpass', amp = .1, at = null, x = null, z = null }) {
        if (!can())
            return;
        let t = at ?? ac.currentTime,
            s = noiseSource(),
            f = filter(kind, frequency, 1.1),
            g = gain(.0001);
        s.connect(f);
        f.connect(g);
        let a = x === null ? (g.connect(master), 1) : spatial(g, x, z);
        g.gain.setValueAtTime(.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(.0002, amp * a), t + .015);
        g.gain.exponentialRampToValueAtTime(.0001, t + duration);
        s.start(t, Math.random() * 1.1);
        s.stop(t + duration + .01);
    }
    function tone(freq, duration, amp, at, type = 'sine', end = freq, x = null, z = null) {
        if (!can())
            return;
        let t = at ?? ac.currentTime, o = osc(type, freq), g = gain(.0001);
        o.connect(g);
        let a = x === null ? (g.connect(master), 1) : spatial(g, x, z);
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(end, t + duration);
        g.gain.setValueAtTime(.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(.0002, amp * a), t + Math.min(.045, duration * .3));
        g.gain.exponentialRampToValueAtTime(.0001, t + duration);
        o.start(t);
        o.stop(t + duration + .015);
    }
    // Each physical foot contact triggers one short, non-tonal shoe impact.
    function surface(x, z) {
        if (groundHeight(x, z) > .10 || [
            [-15.6, 3.4, 6.4, 4.7],
            [-15.2, -11.7, 7.6, 5.4],
            [14.5, -11, 8.2, 6],
            [14.8, .65, 8.8, 6.1],
            [1, 13.9, 7.2, 3.7]
        ].some(([cx, cz, w, d]) => Math.abs(x - cx) < w / 2 && Math.abs(z - cz) < d / 2))
            return 'concrete';
        if ((Math.abs(x) < 9 && Math.abs(z) < 7) || Math.abs(x + 10) < 1.175 || Math.abs(x - 9.2) < 1.125 || Math.abs(z - 8.35) < 1.05 || Math.abs(z + 8.4) < 1.05)
            return 'asphalt';
        return 'gravel';
    }
    function footBuffer(mode, ground, foot, variant) {
        let key = [mode, ground, foot, variant].join(':');
        if (footBuffers.has(key))
            return footBuffers.get(key);
        let zombie = mode === 'zombie',
            drag = zombie && foot === 1,
            sr = ac.sampleRate,
            duration = drag ? .28 : zombie ? .20 : .155,
            buffer = ac.createBuffer(1, Math.ceil(sr * duration), sr),
            a = buffer.getChannelData(0),
            seed = 3417 + variant * 7297 + foot * 1249 + (zombie ? 619 : 0) + (['concrete', 'asphalt', 'gravel'].indexOf(ground) + 1) * 2137,
            lo = 0,
            mid = 0,
            fast = 0,
            peak = 0;
        let texture = ground === 'gravel' ? 1.0 : ground === 'asphalt' ? .65 : .40,
            body = ground === 'concrete' ? .88 : ground === 'asphalt' ? .75 : .62;
        let k1 = 1 - Math.exp(-2 * Math.PI * 115 / sr),
            k2 = 1 - Math.exp(-2 * Math.PI * 650 / sr),
            k3 = 1 - Math.exp(-2 * Math.PI * 2500 / sr);
        for (let i = 0; i < a.length; i++) {
            let t = i / sr;
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            let n = seed / 2147483648 - 1;
            lo += k1 * (n - lo);
            mid += k2 * (n - mid);
            fast += k3 * (n - fast);
            let attack = Math.min(1, t / .004),
                tail = Math.min(1, (duration - t) / .018),
                heel = attack * Math.exp(-t / (zombie ? .037 : .024)),
                sole = t > .022 ? Math.min(1, (t - .022) / .007) * Math.exp(-(t - .022) / .035) : 0,
                scuff = drag && t > .065 ? Math.min(1, (t - .065) / .026) * Math.exp(-(t - .065) / .080) : 0;
            let grain = (n - fast) * .18 + (fast - mid) * .70;
            let v = tail * (
                heel * (lo * 4.8 * body + (mid - lo) * 1.75 + grain * texture * .55)
                + sole * ((mid - lo) * .62 + grain * .64 * texture)
                + scuff * ((mid - lo) * .52 + grain * .60 * texture)
            );
            a[i] = v;
            peak = Math.max(peak, Math.abs(v));
        }
        let scale = .80 / Math.max(.15, peak);
        for (let i = 0; i < a.length; i++)
            a[i] *= scale;
        footBuffers.set(key, buffer);
        return buffer;
    }
    function step(foot) {
        if (!can())
            return;
        steps++;
        let ground = surface(player.x, player.z),
            mode = avatar,
            src = ac.createBufferSource(),
            g = gain((mode === 'zombie' && foot === 1 ? .26 : .22) * (.88 + Math.random() * .20));
        src.buffer = footBuffer(mode, ground, foot, Math.floor(Math.random() * 4));
        src.playbackRate.value = .94 + Math.random() * .12;
        src.connect(g);
        g.connect(master);
        src.onended = () => {
            src.disconnect();
            g.disconnect();
        };
        lastStep = { mode, ground, foot, time: ac.currentTime, duration: src.buffer.duration };
        src.start();
    }
    // Contact occurs at alternating stride extrema (pi/2 and 3pi/2).
    // No movement means no clock advance and no queued or catch-up footsteps.
    function stepContacts(previous, current, mode) {
        let rate = gaitFrequency(mode),
            a = Math.floor((previous * rate - Math.PI / 2) / Math.PI),
            b = Math.floor((current * rate - Math.PI / 2) / Math.PI);
        for (let i = a + 1; i <= b; i++)
            step((i % 2 + 2) % 2);
    }
    function groan(n) {
        if (!can())
            return;
        groans++;
        let t = ac.currentTime, f = 56 + Math.random() * 15;
        let o = osc('sawtooth', f), q = filter('lowpass', 265, 1.7), g = gain(.0001);
        o.connect(q);
        q.connect(g);
        let a = spatial(g, n.x, n.z);
        o.frequency.setValueAtTime(f, t);
        o.frequency.linearRampToValueAtTime(f * 1.18, t + .28);
        o.frequency.exponentialRampToValueAtTime(f * .73, t + 1.15);
        g.gain.setValueAtTime(.0001, t);
        g.gain.exponentialRampToValueAtTime(.22 * a + .0001, t + .22);
        g.gain.exponentialRampToValueAtTime(.0001, t + 1.2);
        o.start(t);
        o.stop(t + 1.22);
        burst({ duration: .6, frequency: 210, amp: .12, at: t + .12, x: n.x, z: n.z });
    }
    function record(final = false) {
        records++;
        if (!can())
            return;
        let t = ac.currentTime;
        [293.66, 440, 587.33].forEach((f, i) => tone(f, .24, .085, t + .095 * i, 'triangle'));
        if (final)
            tone(73.42, .8, .08, t + .18);
    }
    function finale() {
        if (!can())
            return;
        let t = ac.currentTime;
        [146.83, 220, 293.66, 369.99, 440].forEach((f, i) => tone(f, 1.15, .048, t + i * .17, 'sine'));
        burst({ duration: 1.1, frequency: 900, amp: .05, at: t });
    }
    function click() {
        if (can())
            tone(620, .075, .05, ac.currentTime, 'square', 420);
    }
    function update(dt, distance, previous, current) {
        if (!can() || stage !== 'play' || dialog)
            return;
        if (distance > 1e-5)
            stepContacts(previous, current, avatar);
        let t = ac.currentTime;
        if (t >= growlAt) {
            growlAt = t + 3.1 + Math.random() * 3;
            let near = npcs.map(n => ({ n, r: Math.hypot(n.x - player.x, n.z - player.z) })).filter(a => a.r < 10).sort((a, b) => a.r - b.r);
            if (near.length)
                groan(near[Math.floor(Math.random() * Math.min(2, near.length))].n);
        }
        if (t >= sparkAt) {
            sparkAt = t + 1.8 + Math.random() * 2.2;
            let near = nearby();
            if (dist(near) < 7) {
                sparks++;
                burst({ duration: .12, frequency: 2400, amp: .11, x: near.x, z: near.z });
                tone(110, .15, .035, t, 'square', 90, near.x, near.z);
            }
        }
    }
    function reset() {
        lastStep = null;
        growlAt = 0;
        sparkAt = 0;
        steps = 0;
        records = 0;
        groans = 0;
        sparks = 0;
    }
    document.addEventListener(
        'visibilitychange',
        () => {
            hidden = document.hidden;
            ramp(enabled && !hidden ? .65 : 0);
        }
    );
    window.addEventListener('pagehide', () => ramp(0));
    window.addEventListener('pageshow', () => ramp(enabled && !document.hidden ? .65 : 0));
    ui();
    return {
        set,
        toggle,
        update,
        record,
        finale,
        click,
        reset,
        inspect: () => ({
            enabled,
            state: ac?.state ?? 'not-started',
            steps,
            groans,
            records,
            sparks,
            lastStep,
            error: lastError
        })
    };
})();
$('sound').onclick = () => audio.toggle();
