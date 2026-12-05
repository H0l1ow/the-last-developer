// WebGL renderer with orthographic light-space shadow map and colored local lighting.
function shader(type, src) {
    let s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s));
    return s;
}

function prog(v, f) {
    let p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, v));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
        throw new Error(gl.getProgramInfoLog(p));
    return p;
}

const vs = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aEmit;
uniform mat4 uModel, uVP, uLightVP;
out vec3 vWorld, vNormal, vColor;
out vec4 vLight;
out float vEmit;
void main() {
    vec4 w = uModel*vec4(aPos, 1.);
    vWorld = w.xyz;
    vNormal = normalize(mat3(uModel)*aNormal);
    vColor = aColor;
    vLight = uLightVP*w;
    vEmit = aEmit;
    gl_Position = uVP*w;
}
`;
const fs = `#version 300 es
precision highp float;
in vec3 vWorld, vNormal, vColor;
in vec4 vLight;
in float vEmit;
uniform sampler2D uShadow;
uniform vec3 uLightDir;
uniform float uTime, uEffects, uTorch;
uniform vec3 uTorchPos, uTorchDir;
out vec4 outColor;
float hash(vec3 p) {
    p = fract(p*.1031);
    p+=dot(p, p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(
        mix(
            mix(hash(i), hash(i+vec3(1, 0, 0)), f.x),
            mix(hash(i+vec3(0, 1, 0)), hash(i+vec3(1, 1, 0)), f.x),
            f.y
        ),
        mix(
            mix(hash(i+vec3(0, 0, 1)), hash(i+vec3(1, 0, 1)), f.x),
            mix(hash(i+vec3(0, 1, 1)), hash(i+vec3(1, 1, 1)), f.x),
            f.y
        ),
        f.z
    );
}
float shadow(vec3 n) {
    vec3 p = vLight.xyz/vLight.w*.5+.5;
    if (p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
    float bias = max(.0006, .002*(1.-dot(n, uLightDir)));
    float s = 0.;
    for (int i = -1;i<=1;i++)for (int j = -1;j<=1;j++) {
        float d = texture(uShadow, p.xy+vec2(float(i), float(j))/2048.).r;
        s+=p.z-bias<=d?1.:0.;
    }
    return mix(.36, 1., s/9.);
}
vec3 lamp(vec3 p, vec3 col, float power, vec3 n) {
    vec3 d = p-vWorld;
    float r = length(d);
    return col*power*max(.18, dot(n, normalize(d)))/(1.+r*r*.6);
}
void main() {
    vec3 n = normalize(vNormal);
    float sh = shadow(n);
    float nl = max(0., dot(n, uLightDir));
    vec3 ambient = vec3(.30, .39, .49)*(.72+.28*n.y);
    vec3 moon = vec3(.53, .69, .88)*nl*sh*.78;
    vec3 l = ambient+moon;
    float flicker = 1.-uEffects*.23*pow(max(0., sin(uTime*2.7)*sin(uTime*17.)), 8.);
    l+=lamp(vec3(6.14, 3.725, -.71), vec3(1., .57, .24), 5.4, n);
    l+=lamp(vec3(-7.16, 3.725, 4.59), vec3(1., .60, .28), 4.6, n);
    l+=lamp(vec3(-1.7, 2.52, -.72), vec3(1., .58, .22), 2.1*flicker, n);
    l+=lamp(vec3(-6., 2.52, -.72), vec3(1., .63, .32), 1.75, n);
    l+=lamp(vec3(2.55, 1.45, .38), vec3(.30, 1., .56), 2.3, n);
    l+=lamp(vec3(-13.6, 1.45, 7.38), vec3(.30, 1., .56), 2.3, n);
    l+=lamp(vec3(12.9, 1.45, -4.22), vec3(.30, 1., .56), 2.3, n);
    l+=lamp(vec3(13.9, 1.45, 6.78), vec3(.30, 1., .56), 2.3, n);
    l+=lamp(vec3(-14.8, 1.45, -5.12), vec3(.30, 1., .56), 2.3, n);
    l+=lamp(vec3(1.9, 1.45, 12.48), vec3(.30, 1., .56), 2.3, n);
    vec3 tv = vWorld-uTorchPos;
    float td = length(tv);
    float cone = smoothstep(.86, .965, dot(normalize(tv+vec3(.00001)), uTorchDir));
    float fall = 1.-smoothstep(4., 8., td);
    l+=uTorch*vec3(1., .92, .70)*cone*fall*2.1*max(.22, dot(n, -normalize(tv+vec3(.00001))))/(1.+td*td*.12);
    float coarse = noise(vWorld*2.2);
    float fine = noise(vWorld*24.);
    float grit = noise(vWorld*91.);
    float wear = .78+.30*coarse+.20*fine+.09*grit;
    vec3 material = vColor*wear;
    float grime = (1.-smoothstep(.0, .68, vWorld.y))*smoothstep(.46, .79, noise(vWorld*vec3(3., 1., 3.)));
    material = mix(material, material*vec3(.66, .82, .71), grime*.72);
    float rust = smoothstep(.56, .82, noise(vWorld*vec3(3.2, .9, 3.2)))*smoothstep(.025, .17, vColor.r-vColor.b);
    material = mix(material, material*vec3(1.19, .76, .58), rust*.55);
    vec3 col = mix(material*l, vColor*1.35, vEmit);
    float fog = clamp((-vWorld.z+6.)*.012, 0., .16)+.07*exp(-max(0., vWorld.y)*1.6);
    col = mix(col, vec3(.10, .15, .19), fog*(1.-vEmit));
    outColor = vec4(clamp(col, 0., 1.), 1.);
}
`;
const depthVS = `#version 300 es
layout(location = 0)in vec3 aPos;
uniform mat4 uModel, uLightVP;
void main() {
    gl_Position = uLightVP*uModel*vec4(aPos, 1.);
}
`;
const depthFS = `#version 300 es
precision highp float;
void main() {
}
`;
let mainP, depthP, u, du, worldGPU, depthTex, fbo;
const loc = (p, ...names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(p, n)]));

function upload(m) {
    let vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    let n = m.p.length / 3, buf = gl.createBuffer(), a = new Float32Array(n * 10);
    for (let i = 0; i < n; i++)
        a.set([...m.p.slice(i * 3, i * 3 + 3), ...m.n.slice(i * 3, i * 3 + 3), ...m.c.slice(i * 3, i * 3 + 3), m.e[i]], i * 10);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    for (let [index, size, offset] of [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]]) {
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, size, gl.FLOAT, false, 40, offset);
    }
    gl.bindVertexArray(null);
    return { vao, n };
}

function initGL() {
    mainP = prog(vs, fs);
    depthP = prog(depthVS, depthFS);
    u = loc(mainP, 'uModel', 'uVP', 'uLightVP', 'uShadow', 'uLightDir', 'uTime', 'uEffects', 'uTorch', 'uTorchPos', 'uTorchDir');
    du = loc(depthP, 'uModel', 'uLightVP');
    worldGPU = upload(staticMesh);
    for (let p of [parts, humanModel, ...npcParts].flat())
        p.gpu = upload(p.m);
    depthTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depthTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 2048, 2048, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw Error('Shadow framebuffer incomplete');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
}

const lightDir = norm([-5, 11, 8]),
    lightVP = M(ortho(-30, 30, -30, 30, .1, 110), look(mul(lightDir, 55), [0, 0, 0]));
if (gl)
    initGL();
const id = ident();

function draw(gpu, m, loc) {
    gl.uniformMatrix4fv(loc, false, m);
    gl.bindVertexArray(gpu.vao);
    gl.drawArrays(gl.TRIANGLES, 0, gpu.n);
}
