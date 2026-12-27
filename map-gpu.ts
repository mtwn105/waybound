import { ease } from "./camera";
import { channels, themes, type Theme } from "./themes";

// Upload each line once; the vertex shader follows the same rotation as the globe.
// Lines are batched by type and region.
export function buildMapLayer(gl: WebGL2RenderingContext, data: Int16Array) {
  const program = gl.createProgram()!;
  function attach(type: number, source: string) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(
    gl.VERTEX_SHADER,
    `#version 300 es
 layout(location=0) in vec2 degrees;
 uniform vec4 rotation;
 uniform vec2 scale;
 void main(){
 vec2 geo=degrees*vec2(.0000969627362,.0000484813681);
 float x=cos(geo.y)*sin(geo.x);
 float y=sin(geo.y);
 float z=cos(geo.y)*cos(geo.x);
 float depth=z*rotation.x+x*rotation.y;
 vec2 p=vec2(x*rotation.x-z*rotation.y,y*rotation.z-depth*rotation.w);
 gl_Position=vec4(p*scale,depth*rotation.z+y*rotation.w<0.?2.:0.,1.);
 }`,
  );
  attach(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision mediump float;
 uniform vec4 lineColor;
 out vec4 color;
 void main(){color=lineColor;}`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  // Group segments by one-degree cells so close shots submit only nearby roads.
  const cells = new Map<number, number[]>();
  for (let i = 0; i < data.length; i += 2 + 2 * data[i + 1]) {
    for (let j = i + 2; j < i + 2 * data[i + 1]; j += 2) {
      const x = Math.floor(data[j] / 180),
        y = Math.floor(data[j + 1] / 360);
      const key = ((x + 180) % 360) + 360 * (y + 90) + data[i] * 65536;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key)!.push(j);
    }
  }
  const vertices = new Int16Array(data.length * 2);
  const groups = [0, 1, 2, 3].map(() => [] as number[]);
  let length = 0;
  for (const [key, segments] of cells) {
    const start = length;
    for (const j of segments) {
      vertices[length++] = data[j];
      vertices[length++] = data[j + 1];
      vertices[length++] = data[j + 2];
      vertices[length++] = data[j + 3];
    }
    groups[key >>> 16].push(key & 65535, start / 2, (length - start) / 2);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices.subarray(0, length), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.SHORT, false, 0, 0);
  gl.bindVertexArray(null);
  if (gl.getError() !== gl.NO_ERROR) return;
  const rotation = gl.getUniformLocation(program, "rotation"),
    scale = gl.getUniformLocation(program, "scale"),
    color = gl.getUniformLocation(program, "lineColor");
  return (
    w: number,
    h: number,
    r: number,
    lat: number,
    lon: number,
    theme: Theme,
    d: number,
  ) => {
    const alpha = ease((r / Math.min(w, h / 1.1) - 1.5) / 3.5);
    if (!alpha) return;
    const { ink, ocean, land, light } = themes[theme];
    const range =
      (Math.asin(Math.min(1, Math.hypot(w, h) / 2 / r)) * 180) / Math.PI;
    const longitude = (lon * 180) / Math.PI,
      latitude = (lat * 180) / Math.PI;
    const span =
      Math.abs(latitude) + range >= 89
        ? 180
        : range / Math.cos(((Math.abs(latitude) + range) * Math.PI) / 180);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(
      gl.SRC_ALPHA,
      gl.ONE_MINUS_SRC_ALPHA,
      gl.ONE,
      gl.ONE_MINUS_SRC_ALPHA,
    );
    gl.uniform4f(
      rotation,
      Math.cos(lon),
      Math.sin(lon),
      Math.cos(lat),
      Math.sin(lat),
    );
    gl.uniform2f(scale, (2 * r) / w, (2 * r) / h);
    groups.forEach((group, i) => {
      const rgb = channels(i === 1 ? (light ? ocean : land) : ink).map(
        (c) => c / 255,
      );
      gl.uniform4f(
        color,
        ...(rgb as [number, number, number]),
        alpha * [0.27, 0.85, 0.36, 0.52][i],
      );
      gl.lineWidth(Math.max(1, Math.round(d * [0.65, 0.84, 0.84, 1.1][i])));
      for (let j = 0; j < group.length; j += 3) {
        const key = group[j],
          x = (key % 360) - 180,
          y = Math.floor(key / 360) - 90;
        if (Math.abs(y + 0.5 - latitude) > range + 1.5) continue;
        if (Math.abs(((x + 0.5 - longitude + 540) % 360) - 180) > span + 1.5)
          continue;
        gl.drawArrays(gl.LINES, group[j + 1], group[j + 2]);
      }
    });
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  };
}
