/* ================================================================
   NOVA-R SHADER SOURCES — full GLSL program set (Iris / OptiFine)
   Each entry ships verbatim into NOVA-R_Shaders_4.2.1.zip
   ================================================================ */

export type ShaderFile = { path: string; body: string };

const shadersProperties = `# NOVA-R 4.2.1 — pipeline configuration
# Iris 1.6+ / OptiFine HD U I7 compatible

sliders=NOVA_FOG_DENSITY NOVA_EXPOSURE NOVA_SATURATION NOVA_GRAIN_AMOUNT NOVA_SHAFT_STRENGTH
screen=NOVA_PROFILE NOVA_FOG_DENSITY NOVA_EXPOSURE NOVA_SATURATION [ATMOSPHERICS] [MATERIALS] [POSTFX]
screen.ATMOSPHERICS=NOVA_SHAFT_STRENGTH NOVA_RAY_STEPS NOVA_RAIN_BOOST
screen.MATERIALS=NOVA_WETNESS NOVA_PARALLAX_DEPTH
screen.POSTFX=NOVA_GRAIN_AMOUNT NOVA_CA_AMOUNT NOVA_VIGNETTE

variable.float.NOVA_PROFILE=0.0   # [0.0 1.0 2.0] 0=Liberty Rain 1=Santos Sun 2=Neutral Cinema

NOVA_FOG_DENSITY.comment=Density scalar for the 28-step ray-marched volumetric pass.
NOVA_EXPOSURE.comment=Pre-tonemap EV compensation. 1.0 = metered neutral.
NOVA_SATURATION.comment=Post-ACES saturation. Liberty grade wants ~0.86.
NOVA_RAY_STEPS.comment=Volumetric integration steps [16 28 48 64]. Cost is linear.

texture.noise=textures/noise.png
alphaTest.gbuffers_water=off
blend.gbuffers_water=SRC_ALPHA ONE_MINUS_SRC_ALPHA
sunPathRotation=-25.0
shadowMapResolution=2048
shadowDistance=110.0
`;

const gbuffersBasicVsh = `#version 120
// NOVA-R :: gbuffers_basic — unlit lines, selection box, particles baseline
varying vec4 vColor;
void main() {
    gl_Position = ftransform();
    vColor = gl_Color;
}
`;

const gbuffersBasicFsh = `#version 120
varying vec4 vColor;
void main() {
    /* gl_FragData[0] = albedo.rgb, [1] = normals, [2] = specular (labPBR) */
    gl_FragData[0] = vColor;
    gl_FragData[1] = vec4(0.5, 0.5, 1.0, 1.0);
    gl_FragData[2] = vec4(0.0);
}
`;

const gbuffersTerrainVsh = `#version 120
// NOVA-R :: gbuffers_terrain — PBR geometry pass (albedo / normal / specular MRT)
varying vec2 texcoord;
varying vec2 lmcoord;
varying vec4 tint;
varying vec3 viewNormal;
varying vec3 viewPos;

void main() {
    gl_Position = ftransform();
    texcoord   = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
    lmcoord    = (gl_TextureMatrix[1] * gl_MultiTexCoord1).xy;
    tint       = gl_Color;
    viewNormal = normalize(gl_NormalMatrix * gl_Normal);
    viewPos    = (gl_ModelViewMatrix * gl_Vertex).xyz;
}
`;

const gbuffersTerrainFsh = `#version 120
// NOVA-R :: terrain material resolve
// labPBR 1.3: _n map perturbs geometry normal, _s map R = smoothness
#define NOVA_WETNESS 1.0    // [0.0 0.5 1.0] rain response scalar

uniform sampler2D texture;
uniform sampler2D normals;
uniform sampler2D specular;
uniform float rainStrength;
uniform float wetness;

varying vec2 texcoord;
varying vec2 lmcoord;
varying vec4 tint;
varying vec3 viewNormal;
varying vec3 viewPos;

void main() {
    vec4 albedo = texture2D(texture, texcoord) * tint;

    // --- normal reconstruction (tangent approx from view normal) ---
    vec3 nMap  = texture2D(normals, texcoord).xyz * 2.0 - 1.0;
    vec3 N     = normalize(viewNormal + nMap * 0.42);

    // --- specular / smoothness with rain wetting ---
    float smoothness = texture2D(specular, texcoord).r;
    float rainWet    = wetness * rainStrength * NOVA_WETNESS;
    smoothness       = mix(smoothness, max(smoothness, 0.82), rainWet * step(0.5, viewNormal.y * 0.5 + 0.5));

    // --- hemisphere + lightmap resolve (shadow pass adds hard term) ---
    float sky    = pow(lmcoord.y, 1.4);
    float bounce = 0.35 + 0.65 * sky;
    vec3 ambient = mix(vec3(0.16, 0.18, 0.21), vec3(0.52, 0.60, 0.72), sky) * bounce;

    vec3 color = albedo.rgb * ambient;

    gl_FragData[0] = vec4(color, albedo.a);
    gl_FragData[1] = vec4(N * 0.5 + 0.5, 1.0);
    gl_FragData[2] = vec4(smoothness, 0.0, 0.0, 1.0);
}
`;

const gbuffersWaterVsh = `#version 120
// NOVA-R :: gbuffers_water — translucent surface geometry
varying vec2 texcoord;
varying vec2 lmcoord;
varying vec3 viewNormal;
varying vec3 viewPos;
varying vec4 tint;

void main() {
    gl_Position = ftransform();
    texcoord   = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
    lmcoord    = (gl_TextureMatrix[1] * gl_MultiTexCoord1).xy;
    viewNormal = normalize(gl_NormalMatrix * gl_Normal);
    viewPos    = (gl_ModelViewMatrix * gl_Vertex).xyz;
    tint       = gl_Color;
}
`;

const gbuffersWaterFsh = `#version 120
// NOVA-R :: water material — gerstner-ish normals, fresnel, caustics, foam
#define NOVA_WAVE_AMP 1.0   // [0.4 1.0 1.6]

uniform sampler2D texture;
uniform sampler2D noisetex;
uniform float frameTimeCounter;
uniform float rainStrength;
uniform vec3 sunPosition;
uniform vec3 shadowLightPosition;

varying vec2 texcoord;
varying vec2 lmcoord;
varying vec3 viewNormal;
varying vec3 viewPos;
varying vec4 tint;

float caustic(vec2 uv, float t) {
    vec2 p = uv * 7.0 + vec2(t * 0.26, -t * 0.18);
    float c = 0.0;
    c += sin(p.x * 1.7 + sin(p.y * 2.3 + t)) * 0.5;
    c += sin(p.y * 1.3 + sin(p.x * 1.9 - t * 0.7)) * 0.5;
    return pow(max(0.0, 1.0 - abs(c)), 4.0);
}

void main() {
    float t = frameTimeCounter * NOVA_WAVE_AMP;

    // --- dual-octave normal field from noise atlas ---
    vec2 wuv = viewPos.xz * 0.045;
    vec3 nA = texture2D(noisetex, wuv + vec2(t * 0.021, t * 0.013)).rgb * 2.0 - 1.0;
    vec3 nB = texture2D(noisetex, wuv * 2.7 - vec2(t * 0.017, t * 0.029)).rgb * 2.0 - 1.0;
    vec3 N  = normalize(viewNormal + (nA.xy + nB.xy * 0.5) * vec3(0.55, 0.55, 0.0) * 1.4);

    vec3 V = normalize(-viewPos);
    float ndv     = max(dot(N, V), 0.0);
    float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);   // Schlick, water F0

    vec4 base = texture2D(texture, texcoord + N.xy * 0.028) * tint;

    // --- depth-tinted absorption (view-space z as proxy) ---
    float depth = clamp(length(viewPos) * 0.05, 0.0, 1.0);
    vec3 absorbed = mix(vec3(0.05, 0.24, 0.30), vec3(0.008, 0.05, 0.09), depth);

    // --- sun glint: GGX lobe approximation ---
    vec3  L    = normalize(shadowLightPosition);
    vec3  H    = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 180.0) * 2.4;

    float caust = caustic(wuv, t) * (1.0 - depth) * 0.35;
    float foam  = smoothstep(0.965, 1.0, nA.z * 0.5 + 0.5) * 0.5 * NOVA_WAVE_AMP;

    vec3 skyRefl = mix(vec3(0.10, 0.14, 0.18), vec3(0.42, 0.52, 0.62), pow(N.y * 0.5 + 0.5, 2.0));
    vec3 color   = mix(base.rgb * 0.55 + absorbed, skyRefl, fresnel);
    color       += caust * vec3(0.35, 0.62, 0.60) + spec * vec3(1.0, 0.94, 0.82) + foam;

    float alpha = mix(0.62, 0.94, fresnel + depth * 0.4);
    gl_FragData[0] = vec4(color, alpha * base.a);
    gl_FragData[1] = vec4(N * 0.5 + 0.5, 1.0);
    gl_FragData[2] = vec4(0.96, 0.0, 0.0, 1.0);
}
`;

const gbuffersEntitiesVsh = `#version 120
// NOVA-R :: entities — keeps mobs readable under the grade
varying vec2 texcoord;
varying vec2 lmcoord;
varying vec3 viewNormal;
varying vec4 tint;

void main() {
    gl_Position = ftransform();
    texcoord   = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
    lmcoord    = (gl_TextureMatrix[1] * gl_MultiTexCoord1).xy;
    viewNormal = normalize(gl_NormalMatrix * gl_Normal);
    tint       = gl_Color;
}
`;

const gbuffersEntitiesFsh = `#version 120
uniform sampler2D texture;
varying vec2 texcoord;
varying vec2 lmcoord;
varying vec3 viewNormal;
varying vec4 tint;

void main() {
    vec4 albedo = texture2D(texture, texcoord) * tint;
    float key   = max(dot(viewNormal, normalize(vec3(0.4, 0.85, 0.3))), 0.0);
    float sky   = pow(lmcoord.y, 1.3);
    vec3 light  = mix(vec3(0.30, 0.32, 0.36), vec3(0.95, 0.9, 0.8), sky) * (0.55 + 0.45 * key);
    gl_FragData[0] = vec4(albedo.rgb * light, albedo.a);
    gl_FragData[1] = vec4(viewNormal * 0.5 + 0.5, 1.0);
    gl_FragData[2] = vec4(0.15, 0.0, 0.0, 1.0);
}
`;

const shadowVsh = `#version 120
// NOVA-R :: shadow depth pass
varying vec2 texcoord;
void main() {
    gl_Position = ftransform();
    texcoord = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
}
`;

const shadowFsh = `#version 120
// NOVA-R :: shadow depth resolve with alpha discard
uniform sampler2D texture;
varying vec2 texcoord;
void main() {
    vec4 t = texture2D(texture, texcoord);
    if (t.a < 0.45) discard;   // foliage cutouts keep penumbra honest
    gl_FragData[0] = t;
}
`;

const compositeVsh = `#version 120
// NOVA-R :: composite — fullscreen triangle
varying vec2 texcoord;
void main() {
    gl_Position = ftransform();
    texcoord = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
}
`;

const compositeFsh = `#version 120
// NOVA-R :: volumetric atmosphere — ray-marched froxel fog + crepuscular shafts
// Density field: fbm(worldPos * 0.02 + wind) * height falloff * rain boost
#define NOVA_FOG_DENSITY 1.0   // [0.2 0.6 1.0 1.6 2.2]
#define NOVA_RAY_STEPS   28    // [16 28 48 64]
#define NOVA_SHAFT_STRENGTH 1.0  // [0.0 0.5 1.0 1.5]
#define NOVA_RAIN_BOOST  1.0

uniform sampler2D colortex0;
uniform sampler2D depthtex0;
uniform sampler2D noisetex;
uniform sampler2D shadowtex0;
uniform mat4 gbufferProjectionInverse;
uniform mat4 gbufferModelViewInverse;
uniform mat4 shadowModelView;
uniform mat4 shadowProjection;
uniform vec3 sunPosition;
uniform vec3 cameraPosition;
uniform vec3 fogColor;
uniform vec3 skyColor;
uniform float frameTimeCounter;
uniform float rainStrength;
uniform float far;
uniform float viewWidth;
uniform float viewHeight;
uniform int worldTime;

varying vec2 texcoord;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec3 worldFromDepth(vec2 uv, float d) {
    vec4 clip = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    vec4 view = gbufferProjectionInverse * clip;
    view /= view.w;
    return (gbufferModelViewInverse * view).xyz;
}

float densityField(vec3 wp, float t) {
    vec2 wind = vec2(t * 0.55, t * 0.21);
    float n = texture2D(noisetex, wp.xz * 0.016 + wind * 0.02).r;
    float detail = texture2D(noisetex, wp.xz * 0.061 - wind * 0.035).r;
    float hFall = exp(-max(wp.y - 62.0, 0.0) * 0.045);          // valley pooling
    float base  = mix(0.25, 1.0, n * 0.6 + detail * 0.4);
    return base * hFall * NOVA_FOG_DENSITY * (1.0 + rainStrength * 0.9 * NOVA_RAIN_BOOST);
}

float shaftTerm(vec3 wp) {
    // project into shadow space, cheap 2-tap PCF
    vec4 sp = shadowProjection * shadowModelView * vec4(wp, 1.0);
    sp.xyz /= sp.w;
    vec2 suv = sp.xy * 0.5 + 0.5;
    if (sp.z > 1.0 || any(lessThan(suv, vec2(0.002))) || any(greaterThan(suv, vec2(0.998)))) return 1.0;
    float texel = 1.0 / 2048.0;
    float s = 0.0;
    s += float(texture2D(shadowtex0, suv).r > sp.z - 0.0012);
    s += float(texture2D(shadowtex0, suv + vec2(texel * 2.0)).r > sp.z - 0.0012);
    return s * 0.5;
}

void main() {
    vec3 scene = texture2D(colortex0, texcoord).rgb;
    float depth = texture2D(depthtex0, texcoord).r;
    if (depth >= 1.0) { gl_FragData[0] = vec4(scene, 1.0); return; }   // sky handled by atmosphere LUT path

    vec3 wp  = worldFromDepth(texcoord, depth) + cameraPosition;
    vec3 cam = cameraPosition;
    float dist = length(wp - cam);

    // temporal-stable blue-ish dither from noise atlas
    float dith = hash12(gl_FragCoord.xy + fract(frameTimeCounter) * 61.7);
    float stepLen = dist / float(NOVA_RAY_STEPS);
    vec3 dir = (wp - cam) / max(dist, 0.0001);

    bool isDay = worldTime < 12500 || worldTime > 23500;
    vec3 sunTint = isDay ? vec3(1.0, 0.92, 0.78) : vec3(0.42, 0.52, 0.78);
    vec3 fogCol  = mix(skyColor, fogColor, 0.55) * sunTint;

    float acc = 0.0;
    float shaftAcc = 0.0;
    float t = stepLen * (0.5 + dith);

    for (int i = 0; i < NOVA_RAY_STEPS; i++) {
        if (t > dist) break;
        vec3 sp = cam + dir * t;
        float d = densityField(sp, frameTimeCounter);
        acc      += d * stepLen * 0.02;
        shaftAcc += d * shaftTerm(sp) * stepLen * 0.02;
        t += stepLen;
    }

    float trans = exp(-acc);
    vec3 inscatter = fogCol * (1.0 - trans);
    vec3 shafts = sunTint * shaftAcc * 1.8 * NOVA_SHAFT_STRENGTH * trans;

    gl_FragData[0] = vec4(scene * trans + inscatter + shafts, 1.0);
}
`;

const finalVsh = `#version 120
varying vec2 texcoord;
void main() {
    gl_Position = ftransform();
    texcoord = (gl_TextureMatrix[0] * gl_MultiTexCoord0).xy;
}
`;

const finalFsh = `#version 120
// NOVA-R :: final grade — ACES tonemap, profile LUT math, film response
#define NOVA_PROFILE 0        // [0 1 2] 0=Liberty Rain  1=Santos Sun  2=Neutral Cinema
#define NOVA_EXPOSURE 1.0     // [0.7 0.85 1.0 1.15 1.3]
#define NOVA_SATURATION 0.92  // [0.7 0.86 1.0 1.1]
#define NOVA_GRAIN_AMOUNT 0.5 // [0.0 0.25 0.5 0.75 1.0]
#define NOVA_CA_AMOUNT 0.5    // [0.0 0.5 1.0]
#define NOVA_VIGNETTE 0.6     // [0.0 0.3 0.6 1.0]

uniform sampler2D colortex0;
uniform float frameTimeCounter;
uniform int worldTime;

varying vec2 texcoord;

/* Narkowicz ACES fit */
vec3 aces(vec3 x) {
    const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 liftGammaGain(vec3 c, vec3 lift, vec3 gamma, vec3 gain) {
    return gain * (lift * (1.0 - c) + pow(max(c, 0.0), 1.0 / gamma));
}

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

void main() {
    vec2 uv = texcoord;
    vec2 c  = uv - 0.5;

    // --- radial chromatic aberration (3-tap, cheap) ---
    float ca = NOVA_CA_AMOUNT * dot(c, c) * 0.035;
    vec3 col;
    col.r = texture2D(colortex0, uv + c * ca).r;
    col.g = texture2D(colortex0, uv).g;
    col.b = texture2D(colortex0, uv - c * ca).b;

    col *= NOVA_EXPOSURE;

    // --- profile grades -------------------------------------------------
    if (NOVA_PROFILE == 0) {
        /* LIBERTY RAIN — desaturated teal shadows, sodium mids, crushed blacks */
        col = liftGammaGain(col, vec3(0.018, 0.030, 0.034), vec3(1.06, 1.00, 0.94), vec3(0.96, 1.00, 1.04));
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(col, vec3(lum) * vec3(1.02, 0.99, 0.90), 0.26);            // bleach bypass
    } else if (NOVA_PROFILE == 1) {
        /* SANTOS SUN — warm gain, teal-orange split, lifted haze */
        col = liftGammaGain(col, vec3(0.010, 0.022, 0.030), vec3(0.96, 1.02, 1.08), vec3(1.08, 1.02, 0.92));
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col += (1.0 - lum) * vec3(0.012, 0.006, -0.010);                     // orange air
    } else {
        col = liftGammaGain(col, vec3(0.012), vec3(1.02), vec3(1.02));
    }

    // --- saturation in luminance space ---
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(lum), col, NOVA_SATURATION);

    // --- film response: ACES -> gamma ---
    col = aces(col * 1.6);
    col = pow(col, vec3(1.0 / 2.2));

    // --- animated 35mm grain ---
    float g = hash21(uv * vec2(1920.0, 1080.0) + fract(frameTimeCounter * 24.0) * 913.7);
    col += (g - 0.5) * 0.055 * NOVA_GRAIN_AMOUNT * (0.4 + 0.6 * (1.0 - lum));

    // --- vignette ---
    float vig = 1.0 - dot(c, c) * (1.35 * NOVA_VIGNETTE);
    col *= vig;

    gl_FragData[0] = vec4(col, 1.0);
}
`;

export const SHADER_FILES: ShaderFile[] = [
  { path: "shaders/shaders.properties", body: shadersProperties },
  { path: "shaders/gbuffers_basic.vsh", body: gbuffersBasicVsh },
  { path: "shaders/gbuffers_basic.fsh", body: gbuffersBasicFsh },
  { path: "shaders/gbuffers_terrain.vsh", body: gbuffersTerrainVsh },
  { path: "shaders/gbuffers_terrain.fsh", body: gbuffersTerrainFsh },
  { path: "shaders/gbuffers_water.vsh", body: gbuffersWaterVsh },
  { path: "shaders/gbuffers_water.fsh", body: gbuffersWaterFsh },
  { path: "shaders/gbuffers_entities.vsh", body: gbuffersEntitiesVsh },
  { path: "shaders/gbuffers_entities.fsh", body: gbuffersEntitiesFsh },
  { path: "shaders/shadow.vsh", body: shadowVsh },
  { path: "shaders/shadow.fsh", body: shadowFsh },
  { path: "shaders/composite.vsh", body: compositeVsh },
  { path: "shaders/composite.fsh", body: compositeFsh },
  { path: "shaders/final.vsh", body: finalVsh },
  { path: "shaders/final.fsh", body: finalFsh },
];

export const SHADER_README = `NOVA-R SHADERS 4.2.1
====================
Pipeline: 14 GLSL programs | MRT labPBR 1.3 | 2048px shadow map | 28-step volumetrics | ACES grade

INSTALL
-------
1. Iris (recommended): drop this .zip into .minecraft/shaderpacks/ — select "NOVA-R_Shaders_4.2.1.zip" in Video Settings > Shader Packs.
2. OptiFine: same zip, Options > Video Settings > Shaders.
3. Pair with NOVA-R_Resource_4.2.1.zip for full PBR material response (normals + smoothness authored per target).

PROFILES (shaders.properties -> NOVA_PROFILE)
0 — LIBERTY RAIN  : crushed blacks, teal shadows, sodium midtones, bleach bypass
1 — SANTOS SUN    : warm gain, teal/orange split, lifted atmospheric haze
2 — NEUTRAL CINEMA: reference monitor grade for screenshot work

PERFORMANCE
LOW  (GTX 1050 Ti): NOVA_RAY_STEPS=16, shadowMapResolution=1024, NOVA_SHAFT_STRENGTH=0.5
MID  (RTX 3060)   : defaults, 2048 shadow map
HIGH (RTX 4080+)  : NOVA_RAY_STEPS=64, 4096 shadow map (edit shaders.properties)
`;

export const RESOURCE_README = `NOVA-R RESOURCE PACK 4.2.1
==========================
A GTA-grade material library for Minecraft Java (pack_format 15 / 1.20.x).

CONTENTS
- 17 authored block targets at 32x32 (labPBR 1.3)
- Sobel-derived normal maps (_n) for stone, cobble, dirt-side, planks, gravel, bricks, obsidian, netherrack
- Smoothness maps (_s) for all sealed/metallic surfaces
- pack.png engine sigil

INSTALL
- Drop the .zip into .minecraft/resourcepacks/ and enable it.
- For normals + specular response run Iris with a PBR-capable shader (NOVA-R Shaders included).

Every pixel is procedurally synthesized and deterministic — rebuild produces byte-identical atlases.
`;

/* ---------------- snippet library for the UI pass cards ---------------- */
export const PASS_SNIPPETS: Record<string, string> = {
  terrain: `vec3 nMap = texture2D(normals, texcoord).xyz * 2.0 - 1.0;
vec3 N    = normalize(viewNormal + nMap * 0.42);
float smoothness = texture2D(specular, texcoord).r;
float rainWet = wetness * rainStrength * NOVA_WETNESS;
smoothness = mix(smoothness, max(smoothness, 0.82),
             rainWet * step(0.5, viewNormal.y * 0.5 + 0.5));`,
  water: `float ndv     = max(dot(N, V), 0.0);
float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
vec3  H    = normalize(L + V);
float spec = pow(max(dot(N, H), 0.0), 180.0) * 2.4;
color += caust * vec3(0.35,0.62,0.60) + spec * vec3(1.0,0.94,0.82);`,
  shadow: `if (t.a < 0.45) discard;   // foliage penumbra
shadowMapResolution = 2048
shadowDistance      = 110.0
sunPathRotation     = -25.0`,
  volumetrics: `float d = densityField(sp, frameTimeCounter);
acc      += d * stepLen * 0.02;
shaftAcc += d * shaftTerm(sp) * stepLen * 0.02;
vec3 inscatter = fogCol * (1.0 - exp(-acc));
color = scene * exp(-acc) + inscatter + shafts;`,
  grade: `col = liftGammaGain(col, vec3(0.018,0.030,0.034),
                        vec3(1.06,1.00,0.94),
                        vec3(0.96,1.00,1.04));
col = aces(col * 1.6);
col = pow(col, vec3(1.0 / 2.2));
col += (grain - 0.5) * 0.055 * NOVA_GRAIN_AMOUNT;`,
};
