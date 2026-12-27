import { buildMapLayer } from "./map-gpu";
import { themes, channels, type Theme } from "./themes";
// Render only the visible part of the sphere at output resolution.
// Hardware filtering and mipmaps keep fine coastlines stable during zooms.
export function gpuSurface(
  image: HTMLImageElement,
  mask: HTMLImageElement,
  data: Int16Array,
) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
  });
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < image.width) return;
  const program = gl.createProgram()!;
  function shader(type: number, src: string) {
    const sh = gl!.createShader(type)!;
    gl!.shaderSource(sh, src);
    gl!.compileShader(sh);
    gl!.attachShader(program, sh);
    gl!.deleteShader(sh);
  }
  shader(
    gl.VERTEX_SHADER,
    `#version 300 es
 out vec2 uv;
 void main(){
   uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
   gl_Position=vec4(uv,0.,1.);
 }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision highp float;
 in vec2 uv;
 uniform vec4 camera;
 uniform vec2 viewport;
 uniform sampler2D earth, continents;
 uniform vec3 sea, land, rim;
 out vec4 color;
 void main(){
   vec2 xy=uv*viewport;
   float q=1.-dot(xy,xy);
   float z=sqrt(max(0.,q));
   float lat=asin(clamp(xy.y*camera.x+z*camera.y,-1.,1.));
   float lon=atan(xy.x,z*camera.x-xy.y*camera.y)+camera.z;
   vec2 st=vec2(.5+lon*.1591549431,.5-lat*.3183098862);
   vec3 rgb=textureGrad(earth,st,dFdx(st)*.78,dFdy(st)*.78).rgb;
   float m=textureGrad(continents,st,dFdx(st)*.78,dFdy(st)*.78).r;
   float relief=rgb.g-mix(.067,.19,m);
   rgb=mix(sea,land,m)+relief*mix(.42,1.1,m)+max(0.,rgb.r-.27)*vec3(.85,.47,.18);
   float a=1.-z,b=a*a,c=b*b;
   float glow=(c*.7+b*.21+c*c*c)*(.74+.4*xy.y);
   float alpha=clamp(.5+q*camera.w*.5,0.,1.);
   color=vec4(clamp(rgb*(.98+.08*xy.y-.05*xy.x-.52*b)+glow*rim*.5,0.,1.)*alpha,alpha);
 }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  if (gl.getError() !== gl.NO_ERROR) return;
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, mask);
  gl.generateMipmap(gl.TEXTURE_2D);
  if (gl.getError() !== gl.NO_ERROR) return;
  gl.uniform1i(gl.getUniformLocation(program, "continents"), 1);
  const camera = gl.getUniformLocation(program, "camera"),
    viewport = gl.getUniformLocation(program, "viewport");
  const lines = buildMapLayer(gl, data);
  let key = "";
  return Object.assign(
    (
      w: number,
      h: number,
      r: number,
      lat: number,
      lon: number,
      theme: Theme,
      density: number,
    ) => {
      const k = [w, h, r, lat, lon, theme, density].join(":");
      if (k === key) return canvas;
      key = k;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.useProgram(program);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(camera, Math.cos(lat), Math.sin(lat), lon, r);
      gl.uniform2f(viewport, w / (2 * r), h / (2 * r));
      const colors = themes[theme];
      for (const [name, hex] of Object.entries({
        sea: colors.ocean,
        land: colors.land,
        rim: colors.ocean,
      })) {
        gl.uniform3fv(
          gl.getUniformLocation(program, name),
          channels(hex).map((c) => c / 255),
        );
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (density) lines?.(w, h, r, lat, lon, theme, density);
      return canvas;
    },
    { hasLines: !!lines },
  );
}
