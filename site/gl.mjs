// Draws many small cubes with light and depth, using WebGL. One hidden canvas does this for every scene on the page.
// Where WebGL is missing, paint() returns false and the scenes draw flat cubes instead.
import { clamp } from './motion.mjs';

export const stride = 12;
const vertex = `#version 300 es
in vec3 point; in vec3 normal; in vec4 place; in vec4 tint; in vec4 turn;
uniform mat4 camera;
out vec3 facing; out vec3 world; out vec4 color; out float glow;
void main() {
  vec3 s = sin(turn.xyz), c = cos(turn.xyz);
  mat3 spin = mat3(1., 0., 0., 0., c.x, s.x, 0., -s.x, c.x) * mat3(c.y, 0., -s.y, 0., 1., 0., s.y, 0., c.y) * mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.);
  world = place.xyz + spin * (point * place.w);
  facing = spin * normal;
  color = tint;
  glow = turn.w;
  gl_Position = camera * vec4(world, 1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 facing; in vec3 world; in vec4 color; in float glow;
uniform vec4 eye; uniform vec3 light; uniform vec3 ground; uniform vec2 haze;
out vec4 result;
void main() {
  vec3 n = normalize(facing), v = normalize(eye.w > .5 ? eye.xyz - world : eye.xyz);
  float lit = .4 + .62 * max(dot(n, light), 0.) + .1 * max(dot(n, vec3(.75, .1, -.4)), 0.);
  float shine = pow(max(dot(n, normalize(light + v)), 0.), 34.) * .42;
  float rim = pow(1. - max(dot(n, v), 0.), 3.) * .2;
  vec3 paint = color.rgb * mix(lit, 1., glow) + (vec3(shine) + rim * vec3(.58, .64, 1.)) * (1. - glow);
  float far = eye.w > .5 ? smoothstep(haze.x, haze.y, distance(eye.xyz, world)) : 0.;
  result = vec4(mix(ground, paint, clamp(color.a, 0., 1.) * (1. - far)), 1.);
}`;

// A cube with soft edges: every face is a 3 by 3 grid, and the outer ring bends around the edge.
function softCube(round = 0.085) {
  const points = [], normals = [], order = [], steps = [-0.5, -0.5 + round, 0.5 - round, 0.5];
  for (const axis of [0, 1, 2]) for (const side of [-1, 1]) {
    const first = points.length / 3;
    for (const a of steps) for (const b of steps) {
      const p = [0, 0, 0];
      p[axis] = side * 0.5;
      p[(axis + 1) % 3] = a;
      p[(axis + 2) % 3] = b;
      const core = p.map(value => clamp(value, -0.5 + round, 0.5 - round)), away = p.map((value, i) => value - core[i]), length = Math.hypot(...away);
      normals.push(...away.map(value => value / length));
      points.push(...core.map((value, i) => value + away[i] / length * round));
    }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const k = first + i * 4 + j, face = [k, k + 4, k + 5, k, k + 5, k + 1];
      order.push(...(side > 0 ? face : face.reverse()));
    }
  }
  return { points: new Float32Array(points), normals: new Float32Array(normals), order: new Uint16Array(order) };
}

let tools = null, tried = false;
function setUp() {
  tried = true;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const shape = softCube(), attribute = (name, size, data) => {
    const at = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
  };
  attribute('point', 3, shape.points);
  attribute('normal', 3, shape.normals);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shape.order, gl.STATIC_DRAW);
  const each = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, each);
  ['place', 'tint', 'turn'].forEach((name, i) => {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 4, gl.FLOAT, false, stride * 4, i * 16);
    gl.vertexAttribDivisor(at, 1);
  });
  const uniform = Object.fromEntries(['camera', 'eye', 'light', 'ground', 'haze'].map(name => [name, gl.getUniformLocation(program, name)]));
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.enable(gl.SCISSOR_TEST);
  gl.uniform3f(uniform.ground, 11 / 255, 14 / 255, 19 / 255);
  // The browser may take the graphics card away. Scenes then draw flat cubes until it comes back.
  canvas.addEventListener('webglcontextlost', () => { tools = null; });
  tools = { canvas, gl, uniform, count: shape.order.length };
}

/* Draws the first `count` cubes of `data` onto a 2D canvas. Each cube has 12 numbers: place, size, colour 0 to 1, light, three turns and glow. */
export function paint(x, data, count, { camera, eye, haze = [1e6, 2e6], light = [-0.42, 0.88, 0.22] }) {
  if (!tried) try { setUp(); } catch { tools = null; }
  if (!tools) return false;
  const { canvas, gl, uniform } = tools, { width, height } = x.canvas;
  if (canvas.width < width || canvas.height < height) { canvas.width = Math.max(canvas.width, width); canvas.height = Math.max(canvas.height, height); }
  const bottom = canvas.height - height;
  gl.viewport(0, bottom, width, height);
  gl.scissor(0, bottom, width, height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(uniform.camera, false, camera);
  gl.uniform4f(uniform.eye, ...eye);
  gl.uniform3f(uniform.light, ...light);
  gl.uniform2f(uniform.haze, ...haze);
  gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * stride), gl.DYNAMIC_DRAW);
  gl.drawElementsInstanced(gl.TRIANGLES, tools.count, gl.UNSIGNED_SHORT, 0, count);
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(canvas, 0, 0, width, height, 0, 0, width, height);
  x.restore();
  return true;
}
