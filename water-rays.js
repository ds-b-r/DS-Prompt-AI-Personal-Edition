/* ==========================================================
   DS PROMPT AI — LUZ DO SOL ENTRANDO NA ÁGUA
   Desenhado em WebGL dentro da tela do AI Chat.
   ========================================================== */
(() => {
  "use strict";

  /* ---------- AJUSTES RÁPIDOS ---------- */
  const COR = "roxo";        // "roxo" (tema do site) ou "azul" (mar)
  const FORCA = 1.0;         // força dos raios: 0.6 discreto, 1.4 forte
  const VELOCIDADE = 1.0;    // movimento: 0.6 calmo, 1.5 agitado

  const PALETAS = {
    roxo: {
      topo:   [0.230, 0.125, 0.520],
      meio:   [0.085, 0.048, 0.215],
      fundo:  [0.035, 0.027, 0.067],   // #090711, o fundo do site
      raio:   [0.640, 0.530, 1.000],
      brilho: [0.780, 0.820, 1.000]
    },
    azul: {
      topo:   [0.030, 0.300, 0.500],
      meio:   [0.018, 0.120, 0.240],
      fundo:  [0.035, 0.027, 0.067],
      raio:   [0.450, 0.800, 1.000],
      brilho: [0.800, 0.970, 1.000]
    },
    // tema branco: mar claro e raso, com o fundo quase branco para ler bem
    mar: {
      topo:   [0.160, 0.590, 0.860],
      meio:   [0.640, 0.875, 0.965],
      fundo:  [0.930, 0.975, 0.995],
      raio:   [0.780, 0.980, 1.000],
      brilho: [0.920, 1.000, 1.000]
    }
  };

  const VERTEX = `
    attribute vec2 aPos;
    void main() {
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAGMENT = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif

    uniform vec2 uSize;    // tamanho da área em px CSS
    uniform vec2 uRes;     // resolução do canvas
    uniform float uTime;
    uniform float uPower;
    uniform vec3 uTop, uMid, uDeep, uRay, uGlow;

    float hash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    // partículas suspensas na água
    float motes(vec2 p, float cell, float t, float seed) {
      p.x += sin(t * 0.09 + p.y * 0.012 + seed) * 9.0;
      p.y -= t * cell * 0.055;
      vec2 id = floor(p / cell);
      vec2 f = p - id * cell;
      float h = hash(id + seed);
      if (h < 0.62) return 0.0;
      vec2 c = (0.2 + 0.6 * vec2(hash(id + seed + 17.3), hash(id + seed + 41.9))) * cell;
      c += 4.0 * vec2(sin(t * 0.31 + h * 37.0), cos(t * 0.27 + h * 23.0));
      float r = mix(1.1, 2.3, fract(h * 7.31));
      return (1.0 - smoothstep(0.0, r, length(f - c))) * (0.65 + 0.35 * sin(t * 0.8 + h * 53.0));
    }

    void main() {
      vec2 p = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y) * uSize;
      float H = max(uSize.y, 560.0);   // não "pula" quando o teclado abre
      float depth = p.y / H;           // 0 = superfície, 1 = fundo
      float t = uTime;

      // água escurecendo com a profundidade
      vec3 col = mix(uTop, uMid, smoothstep(0.0, 0.40, depth));
      col = mix(col, uDeep, smoothstep(0.28, 0.86, depth));

      // sol fora da tela, acima e um pouco à direita
      vec2 sun = vec2(uSize.x * 0.66, -H * 0.42);
      vec2 d = p - sun;
      float a = atan(d.x, d.y);

      // as ondas entortam de leve os feixes
      a += (noise(vec2(depth * 3.2 - t * 0.17, a * 4.0 + t * 0.03)) - 0.5) * 0.05 * (0.3 + depth);

      // feixes largos, médios e finos, cada um no seu ritmo
      float wide = noise(vec2(a * 9.0 + t * 0.040, t * 0.095));
      float mid  = noise(vec2(a * 23.0 - t * 0.085 + 13.0, t * 0.15));
      float thin = noise(vec2(a * 55.0 + t * 0.120 + 31.0, t * 0.23));
      float shafts = smoothstep(0.36, 0.90, wide * 0.6 + mid * 0.4);
      shafts += smoothstep(0.50, 0.96, mid) * 0.38;
      shafts *= mix(1.0, 0.5 + 1.0 * thin, 1.0 - smoothstep(0.08, 0.66, depth));

      // cada feixe alcança uma profundidade diferente
      float reach = 0.66 + 0.48 * noise(vec2(a * 13.0 + 7.0, t * 0.07));
      float fade = pow(1.0 - smoothstep(0.0, reach, depth), 1.25);
      float rays = shafts * fade * uPower;

      // superfície vista de baixo, com linhas de luz tremulando
      float surf = 1.0 - smoothstep(0.0, 0.19, depth);
      float caustic = 0.0;
      if (surf > 0.001) {
        float z = 1.0 / (0.27 - min(depth, 0.2));   // perspectiva
        vec2 q = vec2((p.x - sun.x) / H * z * 3.1, z * 1.1);
        q += vec2(noise(q * 1.1 + t * 0.22), noise(q * 1.1 - t * 0.18 + 5.0)) * 0.75;
        float r1 = 1.0 - abs(noise(q * 1.5 + vec2(t * 0.25, t * 0.12)) * 2.0 - 1.0);
        float r2 = 1.0 - abs(noise(q * 2.0 - vec2(t * 0.20, -t * 0.16) + 9.0) * 2.0 - 1.0);
        caustic = pow(r1 * r2, 3.5) * surf * surf;
      }
      float sx = (p.x - sun.x) / (uSize.x * 0.48);
      float nearSun = exp(-sx * sx);

      // clarão onde o sol atravessa a água
      vec2 g = (p - vec2(sun.x - uSize.x * 0.05, -18.0)) / vec2(uSize.x * 0.46, H * 0.15);
      float glow = exp(-dot(g, g)) * (0.82 + 0.36 * noise(vec2(t * 0.3, 3.0)));

      vec3 light = uRay * rays * 0.36
                 + uGlow * glow * 0.34 * uPower
                 + uGlow * caustic * (0.16 + 0.42 * nearSun) * uPower
                 + uRay * surf * surf * shafts * 0.12;
      light = clamp(light, 0.0, 1.0);
      col = 1.0 - (1.0 - col) * (1.0 - light);   // clareia sem estourar

      float dust = motes(p, 46.0, t, 3.0) + motes(p, 74.0, t * 1.3, 11.0);
      col += uGlow * dust * (0.045 + 0.42 * rays) * (1.0 - smoothstep(0.45, 0.92, depth));

      // pontilhado invisível que evita "faixas" no degradê escuro
      col += (hash(gl_FragCoord.xy) - 0.5) * (1.5 / 255.0);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const section = document.getElementById("page-chat");
  if (!section) return;

  const canvas = document.createElement("canvas");
  canvas.className = "ds-water";
  canvas.setAttribute("aria-hidden", "true");

  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power"
  });

  // sem WebGL: fica o fundo estático definido no style.css
  if (!gl) return;

  let uniforms = null;
  let frameId = 0;
  let lastFrame = 0;
  let time = 40;

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn("Raios de água:", gl.getShaderInfoLog(shader));
      return null;
    }

    return shader;
  }

  function setup() {
    const vertex = compile(gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    if (!vertex || !fragment) return false;

    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);

    // um triângulo que cobre a tela toda
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const position = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    uniforms = {};
    ["uSize", "uRes", "uTime", "uPower", "uTop", "uMid", "uDeep", "uRay", "uGlow"]
      .forEach(name => {
        uniforms[name] = gl.getUniformLocation(program, name);
      });

    paint();
    gl.uniform1f(uniforms.uPower, FORCA);

    return true;
  }

  function paint() {
    const light = document.documentElement.classList.contains("light");
    const palette = light ? PALETAS.mar : PALETAS[COR] || PALETAS.roxo;
    gl.uniform3fv(uniforms.uTop, palette.topo);
    gl.uniform3fv(uniforms.uMid, palette.meio);
    gl.uniform3fv(uniforms.uDeep, palette.fundo);
    gl.uniform3fv(uniforms.uRay, palette.raio);
    gl.uniform3fv(uniforms.uGlow, palette.brilho);
  }

  function draw() {
    if (!canvas.width || !section.clientWidth) return;
    gl.uniform1f(uniforms.uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function resize() {
    const width = section.clientWidth;
    const height = section.clientHeight;
    if (!width || !height) return;

    // a luz é macia: desenhar em resolução menor poupa bateria
    const scale = Math.min(0.8, Math.sqrt(700000 / (width * height)));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uSize, width, height);
    gl.uniform2f(uniforms.uRes, canvas.width, canvas.height);
    draw();
  }

  function loop(now) {
    frameId = requestAnimationFrame(loop);

    // 30 quadros por segundo bastam para um movimento lento
    if (lastFrame && now - lastFrame < 1000 / 31) return;

    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, 0.1) : 0;
    lastFrame = now;
    time = (time + delta * VELOCIDADE) % 3600;
    draw();
  }

  function start() {
    cancelAnimationFrame(frameId);
    lastFrame = 0;

    // "remover animações" ligado no aparelho: mostra a luz parada
    paint();

    if (calm.matches) {
      draw();
      return;
    }

    frameId = requestAnimationFrame(loop);
  }

  if (!setup()) return;

  section.prepend(canvas);
  section.classList.add("ds-water-on");

  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    cancelAnimationFrame(frameId);
    canvas.hidden = true;
    section.classList.remove("ds-water-on");
  });

  canvas.addEventListener("webglcontextrestored", () => {
    if (!setup()) return;
    canvas.hidden = false;
    section.classList.add("ds-water-on");
    resize();
    start();
  });

  new ResizeObserver(resize).observe(section);
  calm.addEventListener?.("change", start);
  window.addEventListener("ds-settings", start);

  resize();
  start();
})();
