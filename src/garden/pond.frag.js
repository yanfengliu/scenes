export default /* glsl */ `
uniform sampler2D garden;
uniform sampler2D mirror;
uniform mat3 viewBasis;
uniform vec2 field;
uniform float eyeHeight;
uniform vec2 eyeXZ;
uniform float time;
uniform vec3 sunDirection;
uniform float lighting;
varying vec2 uvScreen;

float hash(vec2 p) {
  vec3 s = fract(p.xyx * vec3(.1031, .1030, .0973));
  s += dot(s, s.yzx + 33.33);
  return fract((s.x + s.y) * s.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3. - 2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
             mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
}
void main() {
  vec2 ndc = uvScreen * 2. - 1.;
  vec3 ray = normalize(viewBasis * vec3(ndc * field, -1.));
  vec3 sun = sunDirection;
  vec3 horizon = vec3(.99,.96,.82);
  vec3 sky = vec3(.60,.82,.88);
  vec3 water = vec3(.055,.23,.225);
  if (lighting == 1.) {
    horizon = vec3(1.,.73,.47);
    sky = vec3(.84,.51,.56);
    water = vec3(.21,.16,.17);
  } else if (lighting == 2.) {
    horizon = vec3(.38,.47,.62);
    sky = vec3(.095,.14,.3);
    water = vec3(.035,.10,.16);
  }
  vec3 bg = mix(horizon, sky, smoothstep(0.,.48,ray.y));
  if (ray.y < -.002) {
    float distanceToPond = -eyeHeight / ray.y;
    vec2 p = eyeXZ + ray.xz * distanceToPond;
    vec2 q = p * vec2(3., 21.);
    float wave = noise(q + vec2(.23, .69)*time) * .64 +
                 noise(q*2.7 - vec2(.28,.6)*time) * .26 +
                 noise(q*6.3 + time*.6) * .1;
    vec2 distortion = vec2(.012, .055) * (wave - .5);
    vec4 reflected = texture2D(mirror, uvScreen + distortion);
    vec3 scene = reflected.rgb + (1.-reflected.a) * horizon;
    float fresnel = .24 + .66 * pow(1. + ray.y, 2.);
    bg = mix(water, scene * vec3(.87,.97,.96), fresnel);
    bg += .09 * (wave - .5) + .28 * smoothstep(.77,.90,wave);
    bg += .2 * pow(max(0.,dot(reflect(ray,vec3(0,1,0)),sun)), 30.) * wave;
  }
  vec4 layer = texture2D(garden, uvScreen);
  vec3 color = layer.rgb + (1. - layer.a) * bg;
  float glow = pow(max(0.,dot(ray,sun)), 18.);
  if (lighting < 2.) color += vec3(1.,.84,.59) * glow * (.086 + .14 * lighting);
  color = (color - .38) * 1.06 + .38;
  color *= 1. - .055 * dot(ndc,ndc);
  color += .012 * (hash(gl_FragCoord.xy) - .5);
  gl_FragColor = vec4(color, 1.);
}
`
