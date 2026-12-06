export default /* glsl */ `
uniform mat4 sunMatrix;
uniform vec3 sunDirection;
uniform sampler2D barkMap;
uniform sampler2D woodMap;
uniform sampler2D rockMap;
uniform sampler2D mossMap;
varying vec2 surfaceUV;
uniform sampler2D shadowMapDepth;
uniform float lighting;
uniform float mirrorSign;
uniform float focusDistance;
varying vec4 tint;
varying vec3 world;
varying vec3 norm;
varying vec3 eye;

float hash(vec2 p) {
  vec3 v = fract(p.xyx * vec3(.1031,.1030,.0973));
  v += dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float sunVisibility(vec3 n) {
  vec3 p=(sunMatrix*vec4(world+n*.009,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(p.xy-.5),vec2(.497)))) return 1.;
  float sum=0.;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) {
    float depth=texture2D(shadowMapDepth,p.xy+vec2(x,y)/2048.).r;
    sum+=step(p.z-.00028,depth);
  }
  return sum/9.;
}
// Continuous stone strata across the sides, caps and sloping roof.
vec3 stoneSample(sampler2D tex, vec3 p, vec3 n) {
  vec3 w = pow(abs(n),vec3(5.));
  w /= dot(w,vec3(1.));
  return texture2D(tex,p.zy).rgb*w.x + texture2D(tex,p.xz).rgb*w.y + texture2D(tex,p.xy).rgb*w.z;
}

// Convert small height variations to a shading normal in world space.
// The signed determinant also handles the upside-down pond pass.
vec3 reliefNormal(vec3 n, float relief) {
  vec3 dx=dFdx(world), dy=dFdy(world);
  vec3 u=cross(dy,n), v=cross(n,dx);
  float det=dot(dx,u);
  vec3 slope=(u*dFdx(relief)+v*dFdy(relief))*sign(det)/max(abs(det),1.e-10);
  return normalize(n-slope/(1.+length(slope)));
}
void main(){
  vec3 n = normalize(norm);
  int material=int(tint.a+.5);
  vec3 base=tint.rgb;
  float height=world.y;
  float relief=0.;
  float sheen=.048;
  if(material==4) {
    vec3 bark=texture2D(barkMap,surfaceUV).rgb;
    base=mix(base,vec3(.32,.27,.23),.55)*pow(bark/vec3(.37,.34,.27),vec3(1.18));
    relief=.014*bark.g;
  } else if(material==1) {
    // Keep the grain visible across the pond after mip filtering.
    vec3 wood=texture2D(woodMap,surfaceUV*vec2(.55,.85)).rgb;
    float grain=clamp(1.+(wood.r-.242)*7.5,.28,1.8);
    float worn=smoothstep(1.2,1.7,grain)*.38;
    base=mix(base,vec3(.74,.49,.31),worn)*(.52+.48*grain);
    relief=.0015*grain;
    sheen=.15;
  } else if(material==0 || material==5 || material==6) {
    vec3 p=world*(material==0 ? .94 : .62);
    vec3 rock=stoneSample(rockMap,p,n);
    vec3 moss=stoneSample(mossMap,p*.83,n);
    float patina=smoothstep(.32,.76,rock.g*1.4+n.y*.34+noise(world.xz*2.5)*.22-.17);
    if(material==5) patina=1.;
    if(material==0) patina*=.57;
    float mineral=clamp(rock.g*2.6,.08,1.6);
    vec3 granite=base*(.61+.58*mineral)+.19*(rock-rock.r);
    vec3 growth=moss*(material==5 ? vec3(.63,.88,.44) : vec3(.86,1.,.79));
    base=mix(granite,growth,patina);
    relief=mix(rock.g,moss.g,patina)*(material==0 ? .006 : .018);
    if(material==6) {
      float wet=1.-smoothstep(.025,.23,height+.045*rock.r);
      base*=1.-.45*wet;
      sheen+=wet*.33;
    }
  } else if(material==7) {
    vec2 p=surfaceUV*2.-1.;
    float r=length(p);
    float angle=atan(p.y,p.x)+.09*r;
    float vein=pow(abs(cos(angle*9.+.17*sin(5.*angle))),38.)*smoothstep(.1,.4,r);
    float specks=texture2D(mossMap,world.xz*1.8).g;
    base*=.56+.24*specks+.18*r+.13*vein;
    base=mix(base,vec3(.54,.47,.17),.48*smoothstep(.86,.99,r));
    relief=.00055*vein+.001*specks;
    sheen=.27;
  } else if(material==8) {
    float fold=abs(surfaceUV.x-.5);
    base=mix(base*vec3(.85,.64,.63),base,smoothstep(.0,.78,surfaceUV.y));
    base+=.10*fold+.025*sin(48.*fold);
  } else if(material==9 || material==10) {
    float u=surfaceUV.x*2.-1.;
    float t=surfaceUV.y;
    float ribs=sin(u*23.+2.*sin(5.*t+u));
    base*=.76+.24*t+.06*ribs;
    if(material==9) {
      float guide=abs(u)+1.1*t+.04*ribs;
      base=mix(base,vec3(.96,.88,1.),1.-smoothstep(.47,.86,guide));
      base=mix(base,vec3(1.,.72,.13),1.-smoothstep(.27,.46,guide));
    } else base+=vec3(.12,.09,.13)*t;
    sheen=.015;
  } else if(material==2) {
    base*=.68+texture2D(rockMap,world.xy+world.zy).g;
    sheen=.68;
  }
  vec3 sun=sunDirection;
  float day=sunVisibility(n);
  n=reliefNormal(n,relief);
  float dapple=noise(world.xz*1.3+world.y*.35)*.65+noise(world.xz*5.)*.35;
  float light=day*(.55+.45*smoothstep(.24,.62,dapple));
  vec3 ambient=vec3(.54,.56,.58)+n.y*.14;
  vec3 color=base*(ambient+vec3(1.05,.91,.74)*max(0.,dot(n,sun))*light);
  vec3 viewDir=normalize(cameraPosition*vec3(1.,mirrorSign,1.)-world);
  float spec=pow(max(0.,dot(n,normalize(sun+viewDir))),32.);
  color+=light*spec*sheen;
  if(material<7) color*=.63+.37*smoothstep(.0,.23,height);
  if(material==8) color=mix(color,base,.57);
  if(material>=9) color=mix(color,base,.38);
  vec3 haze=vec3(.82,.88,.84);
  if(lighting==1.) {
    color*=vec3(1.14,.79,.61);
    haze=vec3(1.,.68,.47);
  } else if(lighting==2.) {
    color*=vec3(.32,.43,.64);
    haze=vec3(.29,.36,.52);
  }
  if(material==3) {
    vec2 offset=abs(surfaceUV-.5);
    float glow=1.-smoothstep(.02,.67,length(offset));
    float fibre=texture2D(rockMap,surfaceUV*.6).g;
    color=mix(vec3(.84,.47,.16),vec3(1.18,.92,.62),glow)*(.94+.19*fibre);
  }
  // Keep the entire pixel quad active through texture and relief derivatives.
  if (world.y < 0.) discard;
  // Only trunks and branches yield to the camera. Cutting through stone
  // would leave the lantern's metal lattice hanging in midair.
  if(material==4) {
    float central=1.-smoothstep(.15,.59,length(eye.xy)/-eye.z);
    float clearance=focusDistance*mix(.1,.51,central);
    float fade=smoothstep(clearance-.45,clearance+.5,-eye.z);
    float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    if(fade<=threshold) discard;
  }
  float fog=1.-exp(-.078*max(0.,-eye.z-11.));
  gl_FragColor=vec4(mix(color,haze,fog),1.);
}
`
