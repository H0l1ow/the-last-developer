// Articulated original zombie. Each piece is a separate rigid mesh in local coordinates.
// Local +Z points forward. The same geometry is exported to a standalone GLB below.
function zombieParts(variant = 0) {
    let parts = [];
    function part(name, parent, p, fn) {
        let m = mesh();
        fn(m);
        parts.push({ name, parent, p, m });
        return m;
    }
    let skin = ['#8e9b71', '#879475', '#8f9b7c', '#9ba586'][variant],
        skin2 = ['#697a5a', '#68765c', '#66785d', '#737e62'][variant],
        cloth = ['#58665c', '#765c4d', '#58616c', '#78745a'][variant],
        cloth2 = ['#48554e', '#5d4b42', '#454f5e', '#5d5c4a'][variant],
        pants = ['#3f4b4c', '#4f5149', '#434b53', '#4c504b'][variant],
        boot = '#2b3430';
    part(
        'hips',
        null,
        [0, .82, 0],
        m => {
            box(m, [0, .02, 0], [.4, .22, .28], pants);
            box(m, [0, .115, .008], [.41, .07, .29], '#403d32');
            box(m, [0, .115, .157], [.095, .055, .022], '#8c8a73');
        }
    );
    part(
        'torso',
        'hips',
        [0, .12, 0],
        m => {
            shape(m, cylinder(8, .94, .78), [0, .34, 0], [.56, .63, .40], cloth);
            box(m, [0, .3, .202], [.035, .52, .021], '#394840');
            box(m, [-.11, .34, .201], [.13, .14, .026], '#788576', [0, 0, -.13]);
            box(m, [.15, .42, .202], [.13, .18, .026], '#a0a18b', [0, 0, -.08]);
            box(m, [.15, .45, .219], [.095, .08, .008], '#a6bba0');
            box(m, [-.14, .08, .18], [.14, .08, .03], '#8a8061', [0, 0, .25]);
            shape(m, sphere, [0, .59, -.085], [.49, .30, .42], cloth2);
            if (!variant) {
                box(m, [0, .39, -.255], [.43, .48, .23], '#7e7252', [.03, 0, 0]);
                box(m, [0, .55, -.27], [.44, .15, .25], '#918063');
                box(m, [0, .26, -.375], [.31, .19, .075], '#625a45');
                for (let x of [-.18, .18]) {
                    box(m, [x, .36, .19], [.075, .51, .041], '#a29878', [0, 0, x * .30]);
                    box(m, [x, .36, -.18], [.07, .43, .075], '#4b4534');
                }
                box(m, [0, .37, -.392], [.22, .04, .025], '#b0a182');
            }
            shape(m, cyl, [0, .67, .01], [.21, .17, .22], skin2);
        }
    );
    part(
        'head',
        'torso',
        [0, .71, .025],
        m => {
            shape(m, sphere, [0, .245, 0], [.60, .62, .56], skin);
            shape(m, sphere, [0, .115, .035], [.46, .27, .43], skin2);
            shape(m, sphere, [0, .35, -.04], [.61, .41, .55], '#414c3d', [.04, 0, 0]);
            box(m, [-.19, .41, .123], [.14, .12, .20], '#46513f', [0, .15, .12]);
            box(m, [.17, .42, .10], [.13, .1, .19], '#3d483b', [0, -.2, -.18]);
            for (let x of [-.291, .291])
                shape(m, sphere, [x, .21, 0], [.115, .18, .10], skin2);
            for (let x of [-.115, .115]) {
                shape(m, sphere, [x, .25, .23], [.18, .15, .095], '#3d4c3b');
                shape(m, sphere, [x, .245, .274], [.115, .082, .042], '#d2d7b6', [0, 0, x * .4], .13);
                box(m, [x + .008, .248, .295], [.027, .034, .01], '#4b5541');
                box(m, [x, .34, .225], [.18, .055, .045], '#606b52', [0, 0, x * .65]);
            }
            shape(m, cylinder(5, .35, 1), [0, .195, .275], [.10, .14, .12], skin2, [Math.PI / 2, 0, 0]);
            box(m, [.016, .088, .238], [.21, .055, .048], '#394039', [0, 0, -.12]);
            for (let x of [-.045, .009, .06])
                box(m, [x, .10, .264], [.035, .023, .012], '#bab99a');
            box(m, [-.22, .13, .175], [.085, .06, .025], '#776b56', [0, .5, .4]);
            box(m, [.17, .36, .216], [.055, .045, .02], '#777b56', [0, 0, -.4]);
        }
    );
    for (let side of [-1, 1]) {
        let suffix = side < 0 ? 'L' : 'R';
        part(
            'upperArm' + suffix,
            'torso',
            [side * .29, .49, 0],
            m => {
                shape(m, cylinder(7, .94, .78), [side * .04, -.19, 0], [.205, .40, .22], cloth2, [0, 0, side * .1]);
                box(m, [side * .04, -.32, .006], [.19, .09, .22], '#78836b');
            }
        );
        part(
            'forearm' + suffix,
            'upperArm' + suffix,
            [side * .06, -.37, .015],
            m => {
                shape(m, cylinder(7, .93, .70), [0, -.13, 0], [.165, .31, .16], side < 0 ? skin2 : skin);
                shape(m, sphere, [0, -.29, .018], [.19, .17, .15], skin);
                for (let j = 0; j < 3; j++)
                    box(m, [-.055 + j * .055, -.36, .026], [.041, .09, .065], skin2, [0, 0, (j - 1) * .07]);
            }
        );
        part(
            'thigh' + suffix,
            'hips',
            [side * .119, -.075, 0],
            m => {
                shape(m, cylinder(7, 1, .76), [0, -.19, 0], [.20, .42, .24], pants);
                box(m, [.015, -.26, .122], [.13, .09, .02], '#596461', [0, 0, side * .25]);
            }
        );
        part(
            'shin' + suffix,
            'thigh' + suffix,
            [0, -.39, 0],
            m => {
                shape(m, cylinder(7, .92, .72), [0, -.135, 0], [.175, .32, .19], pants);
                box(m, [0, -.29, .055], [.20, .16, .31], boot);
                box(m, [0, -.354, .06], [.21, .06, .32], '#202a27');
                box(m, [0, -.245, .19], [.17, .04, .045], '#697265');
            }
        );
    }
    if (!variant) {
        let head = parts.find(p => p.name === 'head').m, torso = parts.find(p => p.name === 'torso').m;
        for (let i = 0; i < 6; i++)
            box(
                head,
                [-.20 + i * .073, .43 + (i % 2) * .025, .14],
                [.06, .105, .15],
                i % 2 ? '#39443a' : '#48533e',
                [.1, 0, (i - 2) * .1]
            );
        for (let side of [-1, 1]) {
            for (let i = 0; i < 3; i++)
                box(head, [side * (.21 - i * .019), .19 - i * .035, .214 + i * .009], [.025, .043, .012], '#69775c', [0, 0, side * .6]);
            box(torso, [side * .19, .14, .185], [.12, .036, .025], '#99947a', [0, 0, side * .3]);
            for (let j = 0; j < 4; j++)
                box(torso, [side * .19, .18 + j * .08, .211], [.038, .014, .014], '#8d927b', [0, 0, side * .22]);
            let hand = parts.find(p => p.name === 'forearm' + (side < 0 ? 'L' : 'R')).m;
            for (let j = 0; j < 3; j++)
                box(hand, [-.05 + j * .05, -.38, .053], [.023, .034, .014], '#a0a685');
        }
        for (let y of [.29, .50])
            box(torso, [0, y, -.398], [.30, .025, .02], '#aea083');
        box(torso, [.15, .42, .237], [.075, .012, .008], '#4f6551');
        box(torso, [.15, .40, .237], [.055, .012, .008], '#4f6551');
    }
    return parts;
}

const parts = zombieParts(), npcParts = [zombieParts(1), zombieParts(2), zombieParts(3)];

function gaitFrequency(mode) {
    return mode === 'human' ? 10 : 8.5;
}

function pose(time, walking) {
    let phase = time * (walking ? gaitFrequency('zombie') : 2),
        s = Math.sin(phase),
        c = Math.cos(phase),
        amp = walking ? 1 : 0;
    return {
        hips: [.025 * amp * c, 0, .045 * Math.sin(phase * .5) + .028 * amp * s],
        torso: [.18 + .035 * Math.sin(phase) + .055 * amp, -.055 * amp * s, .05 * Math.cos(phase * .5)],
        head: [.09 + .055 * Math.sin(phase * .5), .05 * Math.sin(phase * .5), -.11 + .035 * Math.cos(phase)],
        upperArmL: [-.66 + amp * .24 * s, 0, -.21],
        upperArmR: [-.28 - amp * .34 * s, 0, .16],
        forearmL: [-.32 + amp * .08 * c, 0, -.05],
        forearmR: [-.15 - amp * .11 * c, 0, .05],
        thighL: [amp * .49 * s, 0, -.055],
        thighR: [-amp * .43 * s, 0, .055],
        shinL: [amp * .39 * Math.pow(Math.max(0, -s), 1.25), 0, 0],
        shinR: [amp * .27 * Math.pow(Math.max(0, s), 1.25), 0, 0]
    };
}
// Living explorer: independent geometry, shared joint names and collision footprint.
function humanParts() {
    const out = [];
    function part(name, parent, p, fn) {
        let m = mesh();
        fn(m);
        out.push({ name, parent, p, m });
    }
    const skin = '#bd9474',
        shade = '#9b755a',
        hair = '#493b32',
        jacket = '#536e80',
        trim = '#364956',
        pants = '#414b55',
        boot = '#2c3237';
    part(
        'hips',
        null,
        [0, .82, 0],
        m => {
            box(m, [0, .02, 0], [.40, .22, .28], pants);
            box(m, [0, .115, 0], [.42, .07, .29], trim);
            box(m, [0, .115, .155], [.10, .05, .024], '#b3a17f');
        }
    );
    part(
        'torso',
        'hips',
        [0, .12, 0],
        m => {
            shape(m, cylinder(8, .96, .78), [0, .34, 0], [.56, .64, .40], jacket);
            box(m, [0, .32, .207], [.055, .54, .026], trim);
            for (let x of [-.14, .14]) {
                box(m, [x, .28, .207], [.15, .16, .03], '#6c8490');
                box(m, [x, .40, .22], [.14, .035, .02], '#a2a99a');
                box(m, [x, .40, .225], [.065, .022, .015], '#d2ad60');
            }
            shape(m, sphere, [0, .58, -.09], [.45, .25, .39], trim);
            shape(m, cyl, [0, .67, 0], [.22, .19, .22], skin);
            box(m, [0, .38, -.26], [.44, .52, .24], '#92795a');
            box(m, [0, .56, -.27], [.45, .13, .25], '#ad946c');
            box(m, [0, .23, -.38], [.32, .19, .065], '#635541');
            for (let x of [-.18, .18]) {
                box(m, [x, .37, .22], [.07, .52, .035], '#9c8b70', [0, 0, x * .20]);
                box(m, [x, .37, -.18], [.07, .48, .06], trim);
            }
            box(m, [.16, .43, .245], [.10, .14, .02], '#d0c8b0');
            box(m, [.16, .44, .258], [.06, .04, .008], '#4b6472');
        }
    );
    part(
        'head',
        'torso',
        [0, .71, .025],
        m => {
            shape(m, sphere, [0, .245, 0], [.55, .59, .52], skin);
            shape(m, sphere, [0, .12, .025], [.43, .25, .40], skin);
            shape(m, sphere, [0, .375, -.045], [.57, .35, .51], hair);
            for (let j = 0; j < 5; j++)
                box(m, [-.19 + j * .09, .41 + .02 * Math.sin(j), .13], [.10, .12, .17], hair, [.08, 0, .14]);
            for (let x of [-.266, .266])
                shape(m, sphere, [x, .22, .0], [.09, .15, .10], shade);
            for (let x of [-.106, .106]) {
                shape(m, sphere, [x, .245, .224], [.115, .067, .034], '#e0d9c9');
                box(m, [x, .244, .245], [.030, .038, .012], '#424d52');
                box(m, [x, .299, .225], [.12, .025, .025], hair, [0, 0, x * .25]);
            }
            shape(m, cylinder(5, .35, 1), [0, .191, .247], [.09, .12, .11], shade, [Math.PI / 2, 0, 0]);
            box(m, [0, .10, .215], [.14, .022, .016], '#855f50');
            box(m, [0, .08, .20], [.15, .025, .015], '#ab7e63');
        }
    );
    for (let side of [-1, 1]) {
        const k = side < 0 ? 'L' : 'R';
        part(
            'upperArm' + k,
            'torso',
            [side * .29, .49, 0],
            m => {
                shape(m, cylinder(8, .95, .8), [side * .04, -.19, 0], [.205, .40, .22], jacket, [0, 0, side * .1]);
                box(m, [side * .04, -.30, .10], [.12, .07, .035], '#a9a791');
            }
        );
        part(
            'forearm' + k,
            'upperArm' + k,
            [side * .06, -.37, .015],
            m => {
                shape(m, cylinder(8, .94, .76), [0, -.12, 0], [.175, .28, .18], jacket);
                box(m, [0, -.235, 0], [.18, .08, .18], trim);
                shape(m, sphere, [0, -.30, .02], [.18, .16, .15], skin);
                shape(m, sphere, [side * -.07, -.29, .055], [.065, .10, .075], shade);
            }
        );
        part(
            'thigh' + k,
            'hips',
            [side * .119, -.075, 0],
            m => {
                shape(m, cylinder(8, 1, .78), [0, -.19, 0], [.20, .42, .24], pants);
                box(m, [side * .075, -.17, .03], [.06, .16, .16], trim);
            }
        );
        part(
            'shin' + k,
            'thigh' + k,
            [0, -.39, 0],
            m => {
                shape(m, cylinder(8, .93, .74), [0, -.135, 0], [.175, .32, .19], pants);
                box(m, [0, -.29, .055], [.20, .16, .31], boot);
                box(m, [0, -.354, .06], [.21, .06, .32], '#202629');
                for (let j = 0; j < 2; j++)
                    box(m, [0, -.24 - j * .025, .17 + j * .025], [.14, .018, .02], '#7a807d');
            }
        );
    }
    return out;
}

const humanModel = humanParts();
let avatar = 'zombie';

function humanPose(time, walking) {
    let phase = time * (walking ? gaitFrequency('human') : 2),
        s = Math.sin(phase),
        c = Math.cos(phase),
        a = walking ? 1 : 0;
    return {
        hips: [0, 0, .025 * a * s],
        torso: [.035 + .035 * a * c, .045 * a * s, -.022 * a * s],
        head: [.015 + .018 * Math.sin(time * 2), 0, .012 * Math.cos(time * 2)],
        upperArmL: [-.08 - .42 * a * s, 0, -.10],
        upperArmR: [-.08 + .42 * a * s, 0, .10],
        forearmL: [-.18 - .12 * a * Math.max(0, s), 0, 0],
        forearmR: [-.18 - .12 * a * Math.max(0, -s), 0, 0],
        thighL: [.52 * a * s, 0, -.035],
        thighR: [-.52 * a * s, 0, .035],
        shinL: [.58 * a * Math.max(0, -s), 0, 0],
        shinR: [.58 * a * Math.max(0, s), 0, 0]
    };
}

function avatarPose(time, walking, mode) {
    return mode === 'human' ? humanPose(time, walking) : pose(time, walking);
}
// Shared distance-driven walk clock; contact events use the same phase.
let gait = 0, gaitTime = 0;

function blendedPose(t, blend, walkTime, mode) {
    let a = avatarPose(t, false, mode), b = avatarPose(walkTime, true, mode);
    return Object.fromEntries(Object.keys(a).map(k => [k, a[k].map((v, i) => v + (b[k][i] - v) * blend)]));
}

function rot(r) {
    return M(RY(r[1]), M(RX(r[0]), RZ(r[2])));
}

function partMatrices(root, time, walking, blend = null, walkTime = time, mode = 'zombie') {
    let res = {},
        rotations = blend === null ? avatarPose(time, walking, mode) : blendedPose(time, blend, walkTime, mode);
    for (let p of (mode === 'human' ? humanModel : parts)) {
        let at = p.p.slice();
        if (p.name === 'hips')
            at[1] += .032 * (blend === null ? Number(walking) : blend) * Math.abs(Math.sin(walkTime * gaitFrequency(mode)));
        res[p.name] = M(p.parent ? res[p.parent] : root, M(T(...at), rot(rotations[p.name] || [0, 0, 0])));
    }
    return res;
}
// Standing NPCs have their own stationary world transforms and idle animation.
const npcs = [
    { x: -1.15, z: -2.75, yaw: .7, scale: 1.04 },
    { x: -16.0, z: 5.7, yaw: 1.1, scale: .94 },
    { x: 16.5, z: -8.5, yaw: -.8, scale: .96 },
    { x: -16.9, z: -8.9, yaw: .3, scale: .91 },
    { x: 17.2, z: 3.9, yaw: -.8, scale: 1.02 }
];
for (let n of npcs)
    blocker(n.x, n.z, .55, .55);
