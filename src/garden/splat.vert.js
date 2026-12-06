export default /* glsl */ `
uniform sampler2D splats;
uniform float reflection;
uniform vec2 resolution;
uniform float lighting;
uniform float focusDistance;
attribute float splatIndex;
varying vec2 local;
varying vec4 tint;
varying vec2 shape;
varying vec2 atlasCoord;
varying float distanceHaze;

vec4 readData(int i) {
  int width = textureSize(splats, 0).x;
  return texelFetch(splats, ivec2(i % width, i / width), 0);
}

void main() {
  int i = int(splatIndex) * 3;
  vec4 center = readData(i);
  vec4 axis = readData(i + 1);
  vec4 pigment = readData(i + 2);
  vec3 color = pigment.rgb;
  vec3 source = center.xyz;
  center.y *= reflection;
  axis.y *= reflection;
  vec3 p = (modelViewMatrix * vec4(center.xyz, 1.)).xyz;
  vec3 v = mat3(modelViewMatrix) * axis.xyz;
  vec4 clip = projectionMatrix * vec4(p, 1.);
  // Project covariance through the perspective Jacobian in pixel units.
  float f = resolution.y * 0.5 * projectionMatrix[1][1] / -p.z;
  vec2 limit = 1.2 / vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
  vec2 slope = clamp(p.xy / -p.z, -limit, limit);
  // Clear near vegetation along the sightline through trees. Match the
  // renderer's near cutoff, and avoid shading fully hidden splats.
  float centerWeight = 1. - smoothstep(.12, .58, length(slope));
  float clearance = focusDistance * mix(.21, .63, centerWeight);
  if (pigment.a >= 5. && abs(center.y) < .21) clearance = 0.;
  float cutoff = max(max(.44, center.w * 4.), clearance);
  if (-p.z <= cutoff) {
    gl_Position = vec4(0.,0.,2.,1.);
    return;
  }
  vec2 u = f * (v.xy + slope * v.z);
  float r2 = center.w * center.w * f * f;
  vec2 diag = r2 * (1. + slope * slope) + u * u + 0.25;
  float off = r2 * slope.x * slope.y + u.x * u.y;
  float mid = (diag.x + diag.y) * 0.5;
  float delta = length(vec2(0.5 * (diag.x - diag.y), off));
  vec2 dir = delta < 0.0001 ? vec2(1., 0.) :
      vec2(cos(0.5 * atan(2. * off, diag.x - diag.y)), sin(0.5 * atan(2. * off, diag.x - diag.y)));
  local = position.xy * 2.75;
  mat2 basis = mat2(dir, vec2(-dir.y,dir.x));
  // A principal axis and its negative represent the same ellipse. Rotate the
  // sampling coordinates with the quad so a sign change cannot flip a spray.
  atlasCoord = basis * local;
  vec2 shift = basis * (local * sqrt(vec2(mid + delta, max(0.25, mid - delta))));
  clip.xy += shift * (2. / resolution) * clip.w;
  gl_Position = clip;
  shape = vec2(pigment.a, mod(splatIndex,4.));
  float fog = 1. - exp(-0.078 * max(0., -p.z - 11.));
  distanceHaze = fog;
  vec3 haze = vec3(.84,.89,.84);
  float sunlight = sin(dot(source.xz,vec2(2.7,1.4))) + sin(dot(source.xy,vec2(4.8,2.7)));
  color *= .87 + .14 * sunlight + .065 * sin(center.z*11.);
  if (lighting == 1.) {
    color *= vec3(1.15, 0.78, 0.63);
    haze = vec3(1., 0.68, 0.47);
  } else if (lighting == 2.) {
    color *= vec3(0.37, 0.46, 0.64);
    haze = vec3(0.29, 0.36, 0.52);
  }
  float fade = smoothstep(cutoff, cutoff + .84, -p.z);
  tint = vec4(mix(color, haze, fog), axis.w * fade);
}
`
