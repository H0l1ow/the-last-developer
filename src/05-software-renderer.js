// CPU fallback: real orthographic 3D triangle rasterizer, depth buffer, cached static scene.
const sw = {
    w: 0,
    h: 0,
    stamp: '',
    base: null,
    baseZ: null,
    pixels: null,
    z: null,
    image: null,
    shadow: null,
    ss: 768
};
const texNoise = new Uint8Array(256 * 256);
let noiseSeed = 715;
for (let i = 0; i < texNoise.length; i++) {
    noiseSeed = (1664525 * noiseSeed + 1013904223) >>> 0;
    texNoise[i] = noiseSeed >>> 24;
}

function textureAt(x, y) {
    let a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    let i = (b & 255) * 256, ii = ((b + 1) & 255) * 256;
    let t = texNoise[i + (a & 255)] * (1 - u) + texNoise[i + ((a + 1) & 255)] * u;
    let w = texNoise[ii + (a & 255)] * (1 - u) + texNoise[ii + ((a + 1) & 255)] * u;
    return (t * (1 - v) + w * v) / 255;
}

const cpuLamps = [
    [[6.14, 3.725, -.71], [1, .57, .24], 5.4],
    [[-7.16, 3.725, 4.59], [1, .60, .28], 4.6],
    [[-1.7, 2.52, -.72], [1, .58, .22], 2.1],
    [[-6, 2.52, -.72], [1, .63, .32], 1.75],
    [[2.55, 1.45, .38], [.30, 1, .56], 2.3],
    ...extraLamps
];

function vertexLamps(p, n, col, em, fog) {
    let light = [0, 0, 0];
    for (let [pos, l, power] of cpuLamps) {
        let v = sub(pos, p), r = dot(v, v), k = power * Math.max(.18, dot(n, norm(v))) / (1 + r * .6);
        for (let i = 0; i < 3; i++)
            light[i] += l[i] * k;
    }
    return light.map((v, i) => 255 * v * col[i] * (1 - em) * (1 - fog));
}

function shadeTri(a, b, c, normal, col, em) {
    let p = mul(add(add(a, b), c), 1 / 3),
        n = normal,
        nl = Math.max(0, dot(n, lightDir)),
        ambient = mul([.30, .39, .49], .72 + .28 * n[1]),
        direct = mul([.53, .69, .88], nl * .78),
        fog = (Math.min(.16, Math.max(0, (-p[2] + 6) * .012)) + .07 * Math.exp(-Math.max(0, p[1]) * 1.6)) * (1 - em),
        base = col.map((v, i) => 255 * ((v * ambient[i] * (1 - em) + v * 1.35 * em) * (1 - fog))),
        sun = col.map((v, i) => 255 * v * direct[i] * (1 - em) * (1 - fog));
    let lamps = vertexLamps(a, n, col, em, fog),
        lampB = sub(vertexLamps(b, n, col, em, fog), lamps),
        lampC = sub(vertexLamps(c, n, col, em, fog), lamps);
    return { base, sun, fog, em, p, n, col, lamps, lampB, lampC };
}

function rasterMesh(m, model, vp, w, h, zbuf, pix, shadowPass = false) {
    let vpM = M(vp, model),
        lpM = shadowPass ? null : M(lightVP, model),
        p = m.p,
        n = m.n,
        c = m.c,
        em = m.e,
        screen = (i, mat, W, H) => {
            let x = p[i], y = p[i + 1], z = p[i + 2];
            return [
                (mat[0] * x + mat[4] * y + mat[8] * z + mat[12] + 1) * W * .5,
                (1 - (mat[1] * x + mat[5] * y + mat[9] * z + mat[13])) * H * .5,
                (mat[2] * x + mat[6] * y + mat[10] * z + mat[14]) * .5 + .5
            ];
        };
    for (let k = 0; k < p.length; k += 9) {
        let a = screen(k, vpM, w, h),
            b = screen(k + 3, vpM, w, h),
            c1 = screen(k + 6, vpM, w, h),
            abx = b[0] - a[0],
            aby = b[1] - a[1],
            acx = c1[0] - a[0],
            acy = c1[1] - a[1],
            det = abx * acy - aby * acx;
        if (Math.abs(det) < .01)
            continue;
        let minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c1[0]))),
            maxX = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c1[0]))),
            minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c1[1]))),
            maxY = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c1[1])));
        if (minX > maxX || minY > maxY)
            continue;
        let inv = 1 / det,
            ux = acy * inv,
            uy = -acx * inv,
            vx = -aby * inv,
            vy = abx * inv,
            dz1 = b[2] - a[2],
            dz2 = c1[2] - a[2];
        let base, sun, la, lb, lc, shading, ta, tb, tc, texStatic = m === staticMesh;
        if (!shadowPass) {
            let aa = tr(model, p.slice(k, k + 3)),
                bb = tr(model, p.slice(k + 3, k + 6)),
                cc = tr(model, p.slice(k + 6, k + 9)),
                normal = norm(cross(sub(bb, aa), sub(cc, aa))),
                sh = shadeTri(aa, bb, cc, normal, c.slice(k, k + 3), em[k / 3]);
            base = sh.base;
            sun = sh.sun;
            shading = sh;
            if (texStatic) {
                let axis = Math.abs(normal[1]) > .65 ? [0, 2] : Math.abs(normal[0]) > Math.abs(normal[2]) ? [2, 1] : [0, 1];
                ta = [aa[axis[0]], aa[axis[1]]];
                tb = [bb[axis[0]] - ta[0], bb[axis[1]] - ta[1]];
                tc = [cc[axis[0]] - ta[0], cc[axis[1]] - ta[1]];
            }
            la = screen(k, lpM, sw.ss, sw.ss);
            lb = screen(k + 3, lpM, sw.ss, sw.ss);
            lc = screen(k + 6, lpM, sw.ss, sw.ss);
        }
        for (let y = minY; y <= maxY; y++) {
            let xx = minX + .5 - a[0],
                yy = y + .5 - a[1],
                u = xx * ux + yy * uy,
                v = xx * vx + yy * vy,
                offset = y * w + minX;
            for (let x = minX; x <= maxX; x++, offset++, u += ux, v += vx) {
                if (u < -.0001 || v < -.0001 || u + v > 1.0001)
                    continue;
                let z = a[2] + u * dz1 + v * dz2;
                z = Math.fround(z);
                if (z >= zbuf[offset] - .00000004)
                    continue;
                zbuf[offset] = z;
                if (shadowPass)
                    continue;
                let sh = 1,
                    lx = Math.floor(la[0] + u * (lb[0] - la[0]) + v * (lc[0] - la[0])),
                    ly = Math.floor(la[1] + u * (lb[1] - la[1]) + v * (lc[1] - la[1])),
                    lz = la[2] + u * (lb[2] - la[2]) + v * (lc[2] - la[2]);
                if (lx >= 0 && lx < sw.ss && ly >= 0 && ly < sw.ss && lz - .0018 > sw.shadow[ly * sw.ss + lx])
                    sh = .39;
                let q = offset * 4, f = 1, rust = 0;
                if (texStatic && shading.em < .1) {
                    let X = ta[0] + tb[0] * u + tc[0] * v,
                        Y = ta[1] + tb[1] * u + tc[1] * v,
                        coarse = textureAt(X * 2.2, Y * 2.2),
                        fine = textureAt(X * 24, Y * 24),
                        grit = texNoise[((Math.floor(Y * 91) & 255) * 256) + (Math.floor(X * 91) & 255)] / 255;
                    f = .78 + .30 * coarse + .20 * fine + .09 * grit;
                    if (shading.p[1] < .68)
                        f *= 1 - .14 * Math.max(0, coarse - .4);
                    rust = Math.max(0, coarse - .56) * Math.min(1, Math.max(0, (shading.col[0] - shading.col[2]) / .17));
                }
                pix[q] = (base[0] + sun[0] * sh + shading.lamps[0] + u * shading.lampB[0] + v * shading.lampC[0]) * f * (1 + rust * .16) + 25.5 * shading.fog;
                pix[q + 1] = (base[1] + sun[1] * sh + shading.lamps[1] + u * shading.lampB[1] + v * shading.lampC[1]) * f * (1 - rust * .22) + 38.25 * shading.fog;
                pix[q + 2] = (base[2] + sun[2] * sh + shading.lamps[2] + u * shading.lampB[2] + v * shading.lampC[2]) * f * (1 - rust * .32) + 48.45 * shading.fog;
                pix[q + 3] = 255;
            }
        }
    }
}

function renderCPU(models) {
    let w = canvas.width, h = canvas.height, stamp = [w, h, halfHeight, ...cameraAt].join(',');
    if (!sw.shadow) {
        sw.shadow = new Float32Array(sw.ss * sw.ss);
        sw.shadow.fill(Infinity);
        rasterMesh(staticMesh, id, lightVP, sw.ss, sw.ss, sw.shadow, null, true);
    }
    if (sw.stamp !== stamp) {
        sw.stamp = stamp;
        sw.w = w;
        sw.h = h;
        sw.image = ctx.createImageData(w, h);
        sw.pixels = sw.image.data;
        sw.z = new Float32Array(w * h);
        sw.base = new Uint8ClampedArray(w * h * 4);
        sw.baseZ = new Float32Array(w * h);
        sw.baseZ.fill(Infinity);
        for (let i = 0; i < sw.base.length; i += 4) {
            sw.base[i] = 10;
            sw.base[i + 1] = 15;
            sw.base[i + 2] = 21;
            sw.base[i + 3] = 255;
        }
        rasterMesh(staticMesh, id, viewProj, w, h, sw.baseZ, sw.base);
    }
    sw.pixels.set(sw.base);
    sw.z.set(sw.baseZ);
    rasterMesh(ring, T(player.x, groundHeight(player.x, player.z), player.z), viewProj, w, h, sw.z, sw.pixels);
    for (let model of models)
        for (let p of model.parts)
            rasterMesh(p.m, model.m[p.name], viewProj, w, h, sw.z, sw.pixels);
    if (torchEnabled && !overview && stage !== "intro")
        lightCPU(w, h, sw.z, sw.pixels);
    ctx.putImageData(sw.image, 0, 0);
}
