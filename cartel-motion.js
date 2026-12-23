/* THE CAFFEINE CARTEL: homepage motion (styles in cartel-motion.css)
   1. Brings the hero photo to life: steam, drifting crema, a breathing red light.
   2. Reveals the sections below as they scroll into view.
   Does nothing when the visitor prefers reduced motion. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* ── Scroll reveals ─────────────────────────── */
  const watch = (el, onEnter, threshold = 0.25) => {
    // Anything already on screen (or above it) stays put: no flash, no re-hiding.
    if (!('IntersectionObserver' in window) || el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('m-wait');
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
      io.disconnect();
      el.classList.replace('m-wait', 'm-in');
      if (onEnter) onEnter(el);
    }, { threshold });
    io.observe(el);
  };

  document.querySelectorAll('.featured-card, .grid .card').forEach((el, i) => {
    el.classList.add('m-up');
    el.style.setProperty('--d', `${i ? (i - 1) * 0.1 : 0}s`);
    // Drop the stagger afterwards, so hovering a card responds at once.
    watch(el, () => setTimeout(() => { el.classList.remove('m-up'); }, 1300), 0.1);
  });
  document.querySelectorAll('h2 .m-bar').forEach(el => watch(el, null, 0.6));
  document.querySelectorAll('.memo .small, .memo .stamp-box').forEach(el => watch(el, null, 0.5));

  const card = document.querySelector('.id-card');
  if (card) {
    const no = card.querySelector('.no'), blank = no.textContent;
    card.classList.add('m-deal');
    watch(card, () => {
      const start = performance.now(), length = 1500;
      const roll = now => {
        const t = Math.min((now - start) / length, 1);
        no.textContent = t < 1 ? String(Math.max(1, Math.round(100 * (1 - (1 - t) ** 3)))).padStart(4, '0') : blank;
        if (t < 1) requestAnimationFrame(roll);
      };
      requestAnimationFrame(roll);
    }, 0.4);
  }

  /* ── Hero photo ─────────────────────────────── */
  const frameEl = document.querySelector('.hero-photo');
  if (frameEl && 'IntersectionObserver' in window && frameEl.getBoundingClientRect().top > innerHeight * 0.6) {
    frameEl.classList.add('m-hold');
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
      io.disconnect();
      frameEl.classList.replace('m-hold', 'm-go');
    }, { threshold: 0.4 });
    io.observe(frameEl);
  }

  const scene = document.querySelector('.hero-photo .scene');
  const photo = scene && scene.querySelector('.photo');
  if (!photo) return;

  // Positions are in pixels of hero-cartel.jpg (960 x 1200).
  // Swap the photo and CUP, CREMA and the steam base need re-measuring.
  const FRAGMENT = `
    precision highp float;
    uniform sampler2D photo;
    uniform vec2 view;
    uniform float time, light;
    const vec2 SIZE = vec2(960., 1200.);
    const vec2 CUP = vec2(478., 505.);
    const vec2 CREMA = vec2(180., 84.);

    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
    }
    float fbm(vec2 p) {
      float sum = 0., amp = .5;
      for (int i = 0; i < 4; i++) { sum += amp * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; amp *= .5; }
      return sum;
    }

    void main() {
      // Same framing as object-fit: cover
      float zoom = max(view.x / SIZE.x, view.y / SIZE.y);
      vec2 at = vec2(gl_FragCoord.x, view.y - gl_FragCoord.y);
      vec2 p = (at - view * .5) / zoom + SIZE * .5;

      // Crema drifts slowly round the cup: two offset samples cross-fade so it never tears
      vec2 q = (p - CUP) / CREMA;
      float inside = 1. - smoothstep(.45, .92, length(q));
      vec2 flow = (vec2(-q.y, q.x) + .5 * (vec2(noise(q * 3.), noise(q * 3. + 9.)) - .5)) * CREMA * inside * .42;
      float a = fract(time * .07), b = fract(a + .5);
      vec3 col = mix(texture2D(photo, (p - flow * (a - .5)) / SIZE).rgb,
                     texture2D(photo, (p - flow * (b - .5)) / SIZE).rgb, abs(1. - 2. * a));
      col = (col - .5) * 1.08 + .5;

      // Red light from the left, breathing; follows the pointer a touch
      float reach = exp(-pow(max(p.x, 0.) / (430. + 260. * light), 2.));
      float breath = .5 + .5 * sin(time * .7);
      col += col * vec3(1.5, .22, .16) * reach * (.08 + .28 * breath);

      // Steam: rises, widens, thins out
      float up = (500. - p.y) / 500.;
      if (up > 0.) {
        vec2 s = vec2((p.x - CUP.x) / 150., p.y / 210. + time * .24);
        float bend = fbm(vec2(s.y * .9, time * .05)) - .47;
        s.x += bend * 2.6 * up;
        vec2 curl = vec2(fbm(s * 1.3 + time * .05), fbm(s * 1.3 + 7.7));
        float smoke = fbm(s * vec2(1.7, .85) + curl * 1.9);
        smoke = smoothstep(.4, .82, smoke);
        float spread = mix(.62, 1.35, up);
        float shape = exp(-pow(s.x / spread, 2.) * 1.6) * smoothstep(0., .16, up) * (1. - smoothstep(.45, 1., up));
        col += mix(vec3(1., .5, .42), vec3(.95, .9, .84), smoothstep(-1., .5, s.x)) * smoke * shape * .78;
      }
      gl_FragColor = vec4(col, 1.);
    }`;

  const begin = () => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return; // The plain photo stays. Still a good photo.

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) {
      gl.texParameteri(gl.TEXTURE_2D, key, value);
    }
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, photo); } catch { return; }

    const uniform = name => gl.getUniformLocation(program, name);
    const uView = uniform('view'), uTime = uniform('time'), uLight = uniform('light');

    const resize = () => {
      const scale = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(scene.clientWidth * scale);
      canvas.height = Math.round(scene.clientHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    let time = 6, last = 0, frame = 0, onScreen = true, light = 0, aim = 0;
    const draw = () => {
      gl.uniform2f(uView, canvas.width, canvas.height);
      gl.uniform1f(uTime, time);
      gl.uniform1f(uLight, light);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const tick = now => {
      frame = requestAnimationFrame(tick);
      if (now - last < 30) return; // About 30fps is plenty for steam, and kinder to batteries
      time += Math.min((now - last) / 1000, 0.1);
      last = now;
      light += (aim - light) * 0.06;
      draw();
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (onScreen && !document.hidden) frame = requestAnimationFrame(tick);
    };

    resize();
    draw();
    photo.after(canvas);
    requestAnimationFrame(() => canvas.classList.add('on'));

    new ResizeObserver(() => { resize(); draw(); }).observe(scene);
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; run(); }).observe(scene);
    document.addEventListener('visibilitychange', run);
    canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(frame); canvas.remove(); });
    if (matchMedia('(hover: hover)').matches) {
      document.querySelector('.hero').addEventListener('pointermove', e => { aim = e.clientX / innerWidth; }, { passive: true });
    }
    run();
  };

  photo.decode().then(begin, () => {});
})();
