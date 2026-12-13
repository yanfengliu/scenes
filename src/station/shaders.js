import { effect, rainRate } from './brush.js';

// Orthographic projection of a Gaussian with covariance r²I + axis axisᵀ.
// Both the light and the eye see the same articulated, wind-blown cloud.
export const vertex = /* glsl */ `
uniform sampler2D splats;
uniform mat4 bones[JOINTS];
uniform float clock, density;
attribute float indexInCloud;
varying vec2 local;
#ifndef CAST
uniform bool points;
#ifndef MIRROR
uniform sampler2D reflection;
#endif
uniform highp sampler2DShadow shade;
uniform mat4 sunMatrix;
uniform vec3 light;
varying vec4 ink;
#endif

vec4 readRecord(int i) {
  int w = textureSize(splats, 0).x;
  return texelFetch(splats, ivec2(i % w, i / w), 0);
}

void main() {
  int i = 4 * int(indexInCloud);
  vec4 center = readRecord(i);
  vec4 axis = readRecord(i+1);
  vec4 normalPart = readRecord(i+2);
  vec4 pigment = readRecord(i+3);
  mat4 joint = bones[int(normalPart.w)];
  vec4 p = joint * vec4(center.xyz, 1.);
  float motion = pigment.w;
  if (motion > 0.) p.x += motion * sin(dot(center.xz, vec2(2.,1.5)) + clock * 1.9);
  if (motion == ${effect.rain}.) {
    float drop = 1. - fract(normalPart.x + clock*${rainRate});
    float height = (3.62-p.y)*drop;
    p.xy += vec2(height*.16,height);
    axis.w *= smoothstep(0.,.45,1.-drop);
  }
  if (motion == ${effect.ripple}.) {
    float age = fract(center.y + clock*${rainRate});
    p.y = .036;
    p.xz += age * axis.xz;
    axis.xyz = vec3(0.);
    axis.w *= (1.-age) * smoothstep(.0,.13,age);
  }
  vec4 source = p;
  mat3 orientation = mat3(joint);
#ifdef MIRROR
  p.y = -p.y;
  orientation[0].y *= -1.;
  orientation[1].y *= -1.;
  orientation[2].y *= -1.;
#endif
  vec4 clip = projectionMatrix * viewMatrix * p;
  vec2 u = (mat3(viewMatrix) * orientation * axis.xyz).xy * density;
  float radius = center.w * length(orientation[0]);
  float variance = pow(radius * density, 2.);
  // A small low-pass footprint keeps grass and hair stable below one pixel.
  float filtered = variance + .056;
  float major = length(u);
  vec2 along = major < .0001 ? vec2(1.,0.) : u / major;
  vec2 sigma = sqrt(vec2(filtered + major*major, filtered));
  local = position.xy * 2.7;
#ifdef CAST
  // Only solid surfaces cast shadows.
  if (motion < 0.) clip.z = 2.;
  local = position.xy * 1.25;
#else
  vec3 n = normalize(mat3(joint) * normalPart.xyz);
  vec3 uvz = (sunMatrix * source).xyz * .5 + .5;
  uvz.z -= (.008 + 1.6*center.w) / 11.9;
  float sun = texture(shade, uvz);
  float diffuse = smoothstep(-.24,.88,dot(n,light));
  vec3 sky = vec3(.26,.39,.58)*(.8 + .27*n.y);
  vec3 fill = vec3(.42,.42,.4) * diffuse * sun;
  // Local light pools follow the fluorescent tube and vending glass.
  vec3 tube = source.xyz - vec3(-.58,2.12,-.37);
  vec3 pane = source.xyz - vec3(-1.95,1.28,-.31);
  float warm = (1.-smoothstep(2.13,2.37,source.y)) / (1. + 1.21*dot(tube,tube));
  float blue = 1. / (1. + 2.41*dot(pane,pane));
  vec3 glow = vec3(1.74,.93,.27)*warm + vec3(.44,.79,1.12)*blue;
  vec3 rgb = pigment.rgb * (sky + fill + glow) + .107*glow;
  float grain = fract(mod(indexInCloud, 701.)*.618034);
  if (normalPart.w < .5) {
    // Water and age break up the painted roof, wood and steel.
    float stain = sin(dot(p.xz,vec2(9.,5.))) * sin(5.*p.y+25.*p.x);
    rgb *= .81 + .36*grain + .12*stain;
  }
  if (motion == ${effect.light}. || motion == ${effect.rain}. || motion == ${effect.ripple}.) rgb = pigment.rgb;
  if (motion == ${effect.glass}.) rgb = vec3(.56,.91,1.) * (.67+max(0.,dot(n,light)));
#ifndef MIRROR
  if (motion == ${effect.wet}.) {
    vec2 uv = .5 + clip.xy*.5;
    float pools = sin(6.*p.x+sin(p.z*12.)) + sin(7.*p.z-.7*p.x);
    uv += vec2(.0015*sin(66.*p.z+clock*2.),.002*cos(33.*p.x+clock*3.));
    vec3 reflected = texture2D(reflection,uv).rgb;
    rgb = mix(rgb*.71, reflected, .41+.41*smoothstep(-.75,.95,pools));
  }
#endif
  float coverage = sqrt(variance * (variance + major*major)) / (sigma.x * sigma.y);
  ink = vec4(rgb, axis.w * coverage);
  if (points) {
    sigma = vec2(.63);
    ink.a = 1.;
  }
#endif
  vec2 offset = mat2(along,vec2(-along.y,along.x)) * (sigma * local);
  clip.xy += offset * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) / density;
  gl_Position = clip;
}
`;

export const fragment = /* glsl */ `
varying vec2 local;
#ifndef CAST
varying vec4 ink;
#endif
void main() {
  float d = dot(local, local);
#ifdef CAST
  if (d > 1.56) discard;
  gl_FragColor = vec4(1.);
#else
  if (d > 7.29) discard;
  gl_FragColor = vec4(ink.rgb, min(1.,1.53*ink.a * exp(-.67*d)));
#endif
}
`;

// Keep the background flat. Only the painted pixels receive the ordered
// dither, a small contrast boost at silhouettes and stepped display colour.
export const pixelPass = /* glsl */ `
uniform sampler2D frame;
varying vec2 st;
const mat4 bayer = mat4(0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main() {
  ivec2 p = ivec2(st * vec2(textureSize(frame, 0)));
  vec3 c = texture2D(frame, st).rgb;
  vec3 blur = .25 * (textureOffset(frame, st, ivec2(1,0)).rgb +
                     textureOffset(frame, st, ivec2(-1,0)).rgb +
                     textureOffset(frame, st, ivec2(0,1)).rgb +
                     textureOffset(frame, st, ivec2(0,-1)).rgb);
  float dither = (bayer[p.x % 4][p.y % 4] - 7.5) / 16.;
  vec3 paint = c + .72 * (c - blur);
  paint = floor(paint * 19. + .5 + dither) / 19.;
  gl_FragColor = vec4(mix(c, paint, smoothstep(.001, .011, length(c-blur))),1.);
}
`;
