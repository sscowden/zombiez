// Model coordinates are in tiles, Y up. Use the same depth convention as
// the billboard feet so a soldier can walk behind a brace or under a canopy.
export const header = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
`
export const camera = `
uniform vec4 view;    // east, depth, tiles per half screen width / height
uniform vec4 axes;    // right.x, -right.z, sin and cos of camera elevation
vec2 ground(vec2 clip){
    vec2 p=clip*view.zw;
    vec2 plane=view.xy+vec2(p.x,-p.y/axes.z);
    return mat2(axes.x,-axes.y,axes.y,axes.x)*plane;
}
vec4 project(vec3 p){
    vec2 plane=mat2(axes.x,axes.y,-axes.y,axes.x)*p.xz;
    vec2 pos=plane-view.xy;
    return vec4(vec2(pos.x,p.y*axes.w-pos.y*axes.z)/view.zw,-plane.y*.012,1.);
}
`
export const sun = `
uniform vec2 sun;
uniform vec3 shadowBox;
vec3 shadowCoord(vec3 p) {
    return vec3(.5+((p.xz-p.y*sun)-shadowBox.xy)*shadowBox.z, .9-p.y*.14);
}
`
const transform = `
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec3 tint;
layout(location=4) in vec2 light;
layout(location=5) in vec4 placement;
layout(location=6) in vec4 spin;
layout(location=7) in vec4 state;
mat3 rotation(){
    return mat3(spin.x,0.,-spin.y,0.,1.,0.,spin.y,0.,spin.x)
        * mat3(1.,0.,0.,0.,spin.z,-spin.w,0.,spin.w,spin.z)
        * mat3(cos(state.w),sin(state.w),0.,-sin(state.w),cos(state.w),0.,0.,0.,1.);
}
vec3 position(mat3 rot){
    vec3 p = point;
    p.y*=state.x;
    return placement.xyz+rot*(p*placement.w);
}
`
export const shadow = `
uniform sampler2DShadow shade;
float contact(vec3 world,float bias){
    vec3 q=shadowCoord(world);
    q.z-=bias;
    if(any(greaterThan(abs(q.xy-.5),vec2(.5))))return 1.;
    vec2 dx=vec2(.45,.91)/float(textureSize(shade,0).x);
    return .25*(texture(shade,q+vec3(dx,0.))+texture(shade,q-vec3(dx,0.))
        +texture(shade,q+vec3(dx.y,-dx.x,0.))+texture(shade,q-vec3(dx.y,-dx.x,0.)));
}
`
const light = `
uniform sampler2D glow;
uniform float day;
vec3 radiosity(vec3 albedo,vec2 p){
    vec2 flash=texture(glow,.5+p/59.).rg;
    return albedo+(albedo+.07)*(vec3(2.35,1.08,.21)*flash.r+vec3(.54,.68,.78)*flash.g);
}
`
export const depth = [
  header +
    transform +
    sun +
    `
void main(){
    vec3 q=shadowCoord(position(rotation()));
    gl_Position=vec4(q*2.-1.,1.);
}`,
  header + 'void main() {}',
]

export function material(dynamic) {
  return [
    header +
      camera +
      transform +
      `
out vec3 world,n;
out vec2 coords,radiance;
out vec3 color;
out vec2 wear;
uniform float bannerTime;
void main(){
    mat3 r=rotation();
    world=position(r);
    if(bannerTime>0.){
        float u=point.x;
        float wave=sin(10.*u-bannerTime*4.1+point.y);
        world+=r*vec3(-.013*u*wave,.034*u*sin(u*9.-bannerTime*3.2),.086*u*wave);
    }
    gl_Position=project(world);
    n=r*normal;
    coords=uv;
    radiance=light;
    color=tint;
    wear=state.yz;
}`,
    header +
      camera +
      sun +
      shadow +
      light +
      (dynamic ? '#define MOBILE\n' : '') +
      `
uniform highp sampler2D salvage;
uniform vec3 grade;
uniform float frost;
in vec3 world,n;
in vec2 coords,radiance;
in vec3 color;
in vec2 wear;
layout(location=0) out vec4 result;
#ifndef MOBILE
layout(location=1) out vec4 evening;
#endif
void main(){
    vec3 v=vec3(axes.y*axes.w,axes.z,axes.x*axes.w);
    vec3 N=normalize(n);
    if(dot(N,v)<0.)N=-N;
    vec3 L=normalize(vec3(sun.x,1.,sun.y));
    vec3 H=normalize(L+v);
    vec3 texel=texture(salvage,coords).rgb;
    vec2 sheet=floor(coords*3.);
    float timber=sheet.y<1. && sheet.x<1.?1.:0.;
    float steel=sheet.y<1. && sheet.x>=1.?1.:.12;
    float lum=dot(texel,vec3(.27,.63,.1));
    vec3 base=texel*color*(1./.58);
    base+=timber*(base*vec3(.192,.151,.115)+vec3(.031,.022,.017));
    // Chipped oxide and end grain catch a ragged highlight on the lit side.
    float metallic=steel*smoothstep(-.18,.02,texel.b-texel.r);
    float ao=clamp(max(color.g,color.r)/.58,.14,1.);
    float dust=frost*smoothstep(.63,.92,lum*.38+N.y*.78)*ao;
    base=mix(base,vec3(.68,.75,.82)*(.55+.6*lum),dust*.73);
    float diffuse=max(0.,dot(N,L));
    float key=contact(world,.002+.003*(1.-diffuse));
    float wrap=.5+.5*N.y;
    float foot=smoothstep(-.23,.45,world.y);
    vec3 sky=mix(vec3(.544,.477,.457),vec3(.764,.851,.926),wrap)*(.82+.18*foot);
    vec3 sunbeam=vec3(1.,.90,.75)*(.136+.59*diffuse)*mix(.25,1.,key);
    float gloss=pow(max(0.,dot(N,H)),19.)*(.035+.38*metallic);
    float rim=pow(1.-clamp(dot(N,v),0.,1.),3.)*(.06+.15*metallic);
    vec3 daylight=base*(sky+sunbeam)*grade
        +(vec3(.65,.77,.91)*rim+vec3(1.,.89,.68)*gloss*key)*ao;
    vec3 moon=base*(sky*.78+vec3(.12,.18,.24)*diffuse*key)*vec3(.67,.83,1.05)
        +vec3(.28,.38,.62)*(gloss*key+rim)*ao;
    vec3 emission=radiance.x*color*wear.y;
    vec3 bounce=vec3(1.,.48,.105)*radiance.y*(.46+base*1.66)*wear.y;
    if(radiance.x>.01){
        float stain=.66+.77*lum;
        if(radiance.x>.399 && radiance.x<.406){
            float reflection=.22+.39*pow(1.-max(0.,dot(N,v)),2.);
            vec3 glass=mix(vec3(.15,.19,.22),vec3(.7,.83,.89),wrap);
            result=vec4(glass*reflection*(.5+day*.5)+vec3(gloss*.27),reflection);
            return;
        }
        daylight=emission*1.24*stain+base*.056;
        moon=emission*1.42*stain+base*.037;
    }else{
        daylight=daylight*wear.x+bounce*.71;
        moon=moon*wear.x+bounce*1.56;
    }
#ifdef MOBILE
    result=vec4(radiosity(mix(moon,daylight,day),world.xz),1.);
#else
    result=vec4(daylight,1.);
    evening=vec4(moon,1.);
#endif
}`,
  ]
}

const fullscreen =
  header +
  `
out vec2 screen;
void main(){
    screen=vec2((gl_VertexID << 1) & 2,gl_VertexID & 2);
    gl_Position=vec4(screen*2.-1.,0.,1.);
}`
export const cast = [
  fullscreen,
  header +
    camera +
    sun +
    shadow +
    `
in vec2 screen;
uniform float day;
uniform bool direct,grid;
uniform sampler2D earth,markings,salvage;
layout(location=0) out vec4 result;
layout(location=1) out vec4 evening;
void main(){
    vec2 p=ground(screen*2.-1.);
    vec3 w=vec3(p.x,.0,p.y);
    float occlusion=1.-(direct?texture(shade,shadowCoord(w)):contact(w,.002));
    vec2 uv=.5+p/64.;
    vec3 floorColor=texture(earth,uv).rgb;
    vec4 ink=texture(markings,uv);
    vec3 surface=mix(floorColor,ink.rgb,ink.a*.91);
    // Recover close-range grit from the high frequencies of the rock
    // swatch. Fade out at regular play distance to avoid sparkling.
    float detail=1.-smoothstep(.009,.022,max(length(dFdx(p)),length(dFdy(p))));
    if(detail>0.) {
        vec2 tile=vec2(.692)+.282*abs(fract(mat2(.223,.128,-.128,.223)*p)*2.-1.);
        vec3 rough=textureLod(salvage,tile,0.).rgb-textureLod(salvage,tile,3.1).rgb;
        float fleck=dot(rough,vec3(.31,.59,.1));
        surface+=detail*(surface*1.04+.076)*fleck;
    }
    if(any(greaterThan(abs(p),vec2(32.))))surface=vec3(.047,.098,.114);
    vec3 dark=mix(surface,vec3(.031,.083,.165),.65);
    result=vec4(surface*(1.-occlusion*.61)+vec3(.025,.057,.08)*occlusion,1.);
    evening=vec4(dark*(1.-occlusion*.25)+vec3(.005,.016,.021)*occlusion,1.);
    if(grid && all(lessThan(abs(p),vec2(29.52)))){
        vec2 line=abs(fract(p)-.5)/fwidth(p);
        float edge=(1.-smoothstep(.0,1.,min(line.x,line.y)))*.205;
        result.rgb=mix(result.rgb,vec3(.94,.917,.776),edge);
        evening.rgb=mix(evening.rgb,vec3(.94,.917,.776),edge);
    }
    if(direct)result=mix(evening,result,day);
}`,
]
export const composite = [
  fullscreen,
  header +
    camera +
    light +
    `
uniform sampler2D noon, dusk;
uniform vec4 crop;
uniform highp sampler2D distanceMap;
in vec2 screen;
out vec4 result;
void main(){
    vec2 uv=(screen-.5)*crop.xy+crop.zw;
    vec4 a=texture(noon,uv);
    if(a.a<.001)discard;
    vec4 c=mix(texture(dusk,uv),a,day);
    float depth=texture(distanceMap,uv).r;
    float y=(.5-depth)/.006;
    float east=(screen.x*2.-1.)*view.z+view.x;
    vec2 p=mat2(axes.x,-axes.y,axes.y,axes.x)*vec2(east,y);
    if(depth>=.99)p=ground(screen*2.-1.);
    vec3 lit=radiosity(c.rgb,p);
    if(depth>=.99)lit=mix(lit,c.rgb,smoothstep(29.,30.,max(abs(p.x),abs(p.y))));
    result=vec4(lit,c.a);
    gl_FragDepth=depth;
}`,
]

// The placement model draws its nearest surface once, including when
// previewing a blocked tile behind another structure.
const designVertex =
  header +
  camera +
  transform +
  `
out vec3 N;
out vec3 weathering;
out vec2 tex;
out float allowed;
void main(){
    mat3 r=rotation();
    gl_Position=project(position(r));
    N=r*normal;
    weathering=tint;
    tex=uv;
    allowed=state.z;
}
`
export const silhouette = [designVertex, header + 'void main(){}']
export const blueprint = [
  designVertex,
  header +
    `
uniform sampler2D salvage;
in vec3 N;
in vec3 weathering;
in vec2 tex;
in float allowed;
out vec4 result;
void main(){
    vec3 tint=allowed>.5?vec3(.42,1.,.61):vec3(1.,.25,.155);
    vec3 timber=texture(salvage,tex).rgb*weathering/.58;
    float weight=.64+.39*max(0.,dot(normalize(N),normalize(vec3(1.,1.,.3))));
    result=vec4(mix(timber,tint,.375)*weight,.825);
}`,
]
