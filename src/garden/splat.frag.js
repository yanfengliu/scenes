export default /* glsl */ `
varying vec2 local;
varying vec4 tint;
varying vec2 shape;
varying vec2 atlasCoord;
varying float distanceHaze;
uniform sampler2D foliage;
void main() {
  float d = dot(local, local);
  if (d > 7.56 || tint.a < .004) discard;
  float gaussian = exp(-.5*d);
  vec3 color = tint.rgb;
  float alpha = gaussian;
  if (shape.x > .5 && shape.x < 4.5) {
    vec2 uv = (vec2(shape.y,shape.x-1.) + .5 + atlasCoord/5.5) * .25;
    vec4 detail = texture2D(foliage,uv);
    vec3 fold = mix(vec3(.65),1.32*detail.rgb/max(.01,detail.a),smoothstep(.03,.34,detail.a));
    color *= mix(fold,vec3(1.),smoothstep(.18,.81,distanceHaze));
    alpha = min(1., gaussian*2.85) * min(1., detail.a*1.95);
  } else if (shape.x >= 4.5) {
    bool petal=shape.x>5.5;
    float edge = petal ? dot(local*vec2(.55,.72),local*vec2(.55,.72)) :
        abs(local.y)*.91 + pow(abs(local.x)*.49,1.8);
    alpha = (1.-smoothstep(.73,1.08,edge)) * min(1.,2.6*gaussian);
    if(petal) {
      color *= 1.05-.13*edge+.05*cos(7.*local.y+local.x);
    } else {
      color *= .89-.13*abs(local.y)+.13*exp(-170.*local.y*local.y);
    }
  }
  gl_FragColor = vec4(color, tint.a*alpha);
}
`
