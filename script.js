/* Interactive visualizations for The Riemann Hypothesis (1D, 2D, 3D, 4D) */
(function () {
    const $ = id => document.getElementById(id);
    if (!$('one')) return;

    const col = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

    function setupCanvas(id, w, h) {
        const c = $(id);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        c.width = w * dpr;
        c.height = h * dpr;
        const ctx = c.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { canvas: c, ctx, w, h };
    }

    // Borwein acceleration for Riemann zeta function ζ(σ + it)
    const N = 40, d = [];
    {
        let s = 0, t = 1 / N;
        for (let i = 0; i <= N; i++) {
            s += t;
            d.push(N * s);
            t *= 4 * (N + i) * (N - i) / ((2 * i + 1) * (2 * i + 2));
        }
    }

    function zeta(x, t) {
        let a = 0, b = 0;
        for (let k = 0; k < N; k++) {
            const m = (k % 2 ? -1 : 1) * (d[k] - d[N]) * Math.pow(k + 1, -x);
            const p = -t * Math.log(k + 1);
            a += m * Math.cos(p);
            b += m * Math.sin(p);
        }
        a /= -d[N];
        b /= -d[N];
        const q = Math.pow(2, 1 - x);
        const p = -t * Math.log(2);
        const u = 1 - q * Math.cos(p);
        const v = -q * Math.sin(p);
        const n = u * u + v * v;
        return [(a * u + b * v) / n, (b * u - a * v) / n];
    }

    const isPrime = n => {
        if (n < 2) return false;
        for (let q = 2; q * q <= n; q++) if (n % q === 0) return false;
        return true;
    };

    // 1D: Primes vs Prime Number Theorem estimate
    const c1 = setupCanvas('one', 680, 210);
    let upTo = 100;
    function drawOne(n) {
        upTo = Math.max(10, Math.min(200, n));
        const { ctx, w, h } = c1;
        ctx.clearRect(0, 0, w, h);

        // Baseline & subtle grid
        ctx.strokeStyle = col('--line');
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(16, 154);
        ctx.lineTo(w - 16, 154);
        ctx.stroke();

        const mapX = i => 18 + (i - 1) / 199 * (w - 36);
        let count = 0;
        for (let i = 2; i <= 200; i++) {
            const p = isPrime(i);
            const active = i <= upTo;
            ctx.globalAlpha = active ? 1 : 0.24;
            ctx.fillStyle = col(p ? '--b' : '--a');
            const x = mapX(i);
            if (p) {
                ctx.fillRect(x - 1, 78, 2.4, 76);
                if (active) count++;
            } else {
                ctx.fillRect(x - 0.5, 145, 1.4, 9);
            }
        }
        ctx.globalAlpha = 1;

        // Marker line
        const mx = mapX(upTo);
        ctx.strokeStyle = col('--ink');
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(mx, 22);
        ctx.lineTo(mx, 174);
        ctx.stroke();
        ctx.setLineDash([]);

        // Labels
        ctx.fillStyle = col('--ink');
        ctx.font = '500 12px "IBM Plex Mono", monospace';
        ctx.fillText(`SHOWING PRIMES UP TO ${upTo}`, 18, 30);

        ctx.fillStyle = col('--ink-subtle');
        ctx.font = '11px "IBM Plex Mono", monospace';
        for (const tick of [2, 50, 100, 150, 200]) {
            ctx.fillText(String(tick), mapX(tick) - 8, 190);
        }

        // Legend
        ctx.fillStyle = col('--b');
        ctx.fillRect(w - 155, 21, 10, 10);
        ctx.fillStyle = col('--ink-muted');
        ctx.fillText('Prime', w - 140, 30);
        ctx.fillStyle = col('--a');
        ctx.fillRect(w - 92, 21, 10, 10);
        ctx.fillStyle = col('--ink-muted');
        ctx.fillText('Composite', w - 77, 30);

        const guess = upTo / Math.log(upTo);
        $('o1').textContent = `π(${upTo}) = ${count} primes. Smooth estimate n / ln n = ${guess.toFixed(1)} (error: ${(count - guess >= 0 ? '+' : '')}${(count - guess).toFixed(1)}).`;
        if ($('oneSlider')) $('oneSlider').value = String(upTo);
    }

    $('less').onclick = () => drawOne(upTo - 10);
    $('more').onclick = () => drawOne(upTo + 10);
    if ($('oneSlider')) $('oneSlider').oninput = e => drawOne(+e.target.value);

    // 2D: Domain coloring of ζ(s)
    const twoCanvas = $('two');
    const twoCtx = twoCanvas.getContext('2d');
    const TW = 340, TH = 400;
    const im = twoCtx.createImageData(TW, TH);
    for (let j = 0; j < TH; j++) {
        for (let i = 0; i < TW; i++) {
            const [a, b] = zeta(0.02 + i / TW * 1.48, (TH - j) / 10);
            const hue = (Math.atan2(b, a) / 6.2831853 + 1) % 1;
            const light = Math.min(1, Math.hypot(a, b)) * 0.65 + 0.05;
            const k = (j * TW + i) * 4;
            [0, 8, 4].forEach((o, z) => {
                const q = (o + hue * 12) % 12;
                im.data[k + z] = 255 * (light - 0.8 * Math.min(light, 1 - light) * Math.max(-1, Math.min(q - 3, 9 - q, 1)));
            });
            im.data[k + 3] = 255;
        }
    }

    const ZEROS = [14.1347, 21.0220, 25.0109, 30.4249, 32.9351, 37.5862];
    let zi = -1, mark = null;

    function drawTwo(px, py) {
        twoCtx.putImageData(im, 0, 0);
        // Critical line σ = 1/2
        const critX = (0.5 - 0.02) / 1.48 * TW;
        twoCtx.strokeStyle = 'rgba(255,255,255,0.85)';
        twoCtx.lineWidth = 1.5;
        twoCtx.setLineDash([5, 4]);
        twoCtx.beginPath();
        twoCtx.moveTo(critX, 0);
        twoCtx.lineTo(critX, TH);
        twoCtx.stroke();
        twoCtx.setLineDash([]);

        twoCtx.fillStyle = 'rgba(255,255,255,0.92)';
        twoCtx.font = 'bold 12px monospace';
        twoCtx.fillText('σ = ½', critX + 6, 18);

        if (px == null || py == null) return;
        const s = 0.02 + px / TW * 1.48;
        const t = (TH - py) / 10;
        const [a, b] = zeta(s, t);
        $('o2').textContent = `s = ${s.toFixed(3)} + ${t.toFixed(3)}i   |ζ(s)| = ${Math.hypot(a, b).toFixed(4)}`;

        twoCtx.strokeStyle = '#ffffff';
        twoCtx.lineWidth = 2.5;
        twoCtx.beginPath();
        twoCtx.arc(px, py, 9, 0, Math.PI * 2);
        twoCtx.stroke();
    }

    $('zero').onclick = () => {
        zi = (zi + 1) % ZEROS.length;
        mark = [(0.5 - 0.02) / 1.48 * TW, TH - ZEROS[zi] * 10];
        drawTwo(mark[0], mark[1]);
    };

    function twoPointer(e) {
        const rect = twoCanvas.getBoundingClientRect();
        const x = Math.max(0, Math.min(TW, (e.clientX - rect.left) * TW / rect.width));
        const y = Math.max(0, Math.min(TH, (e.clientY - rect.top) * TH / rect.height));
        mark = [x, y];
        drawTwo(x, y);
    }
    twoCanvas.addEventListener('click', twoPointer);

    // 3D: Magnitude landscape |ζ(σ + it)|
    const c3 = setupCanvas('three', 680, 400);
    const G = Array.from({ length: 131 }, (_, j) =>
        Array.from({ length: 29 }, (_, i) => Math.min(3, Math.hypot(...zeta(0.1 + i * 0.05, j * 0.3))))
    );
    let ang = 0.55;

    function drawThree() {
        const { ctx, w, h } = c3;
        ctx.clearRect(0, 0, w, h);
        const pt = (i, j) => {
            const x = (i - 8) * 11;
            const z = (j - 65) * 3.5;
            const X = x * Math.cos(ang) - z * Math.sin(ang);
            const Z = x * Math.sin(ang) + z * Math.cos(ang);
            return [w / 2 + X, 258 + Z * 0.4 - G[j][i] * 58];
        };
        const polyline = (pts, stroke, lw, alpha = 1) => {
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = stroke;
            ctx.lineWidth = lw;
            ctx.beginPath();
            pts.forEach((p, idx) => idx ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
            ctx.stroke();
            ctx.globalAlpha = 1;
        };

        for (let j = 0; j < 131; j += 3) {
            polyline(G[j].map((_, i) => pt(i, j)), col('--a'), 0.75, 0.55);
        }
        for (let i = 0; i < 29; i += 4) {
            polyline(G.map((_, j) => pt(i, j)), col('--a'), 0.75, 0.55);
        }
        // Highlight critical line i = 8 -> σ = 0.5
        polyline(G.map((_, j) => pt(8, j)), col('--b'), 3, 1);

        ctx.fillStyle = col('--ink-subtle');
        ctx.font = '11px "IBM Plex Mono", monospace';
        ctx.fillText('Vermilion ridge = critical line σ = ½   •   Drag canvas or use buttons to rotate', 16, h - 14);
    }

    $('left').onclick = () => { ang -= 0.3; drawThree(); };
    $('right').onclick = () => { ang += 0.3; drawThree(); };
    let dragging3 = false, lastX3 = 0;
    c3.canvas.addEventListener('pointerdown', e => { dragging3 = true; lastX3 = e.clientX; });
    window.addEventListener('pointermove', e => {
        if (!dragging3) return;
        ang += (e.clientX - lastX3) * 0.01;
        lastX3 = e.clientX;
        drawThree();
    });
    window.addEventListener('pointerup', () => { dragging3 = false; });

    // 4D: Output curve along the critical line ζ(½ + it)
    const c4 = setupCanvas('four', 680, 390);
    let T4 = 15, timer4 = null;

    function drawFour(T) {
        T4 = Math.max(0.5, Math.min(40, T));
        const { ctx, w, h } = c4;
        ctx.clearRect(0, 0, w, h);
        const cx = w * 0.44, cy = h * 0.5, scale = 76;

        // Axes
        ctx.strokeStyle = col('--line-strong');
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, cy); ctx.lineTo(w, cy);
        ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
        ctx.stroke();

        // Origin label
        ctx.fillStyle = col('--ink-subtle');
        ctx.font = '11px monospace';
        ctx.fillText('Re(ζ)', w - 42, cy - 6);
        ctx.fillText('Im(ζ)', cx + 6, 16);
        ctx.fillText('0', cx + 5, cy + 14);

        // Trail
        ctx.strokeStyle = col('--a');
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        let z = [0, 0];
        for (let t = 0; t <= T4; t += 0.05) {
            z = zeta(0.5, t);
            const x = cx + z[0] * scale;
            const y = cy - z[1] * scale;
            t === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Origin ring
        ctx.strokeStyle = col('--ink-muted');
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        ctx.stroke();

        // Moving dot
        ctx.fillStyle = col('--b');
        ctx.beginPath();
        ctx.arc(cx + z[0] * scale, cy - z[1] * scale, 6.5, 0, Math.PI * 2);
        ctx.fill();

        const mag = Math.hypot(z[0], z[1]);
        const nearZero = mag < 0.12 ? '  ★ Near a zero!' : '';
        $('o4').textContent = `t = ${T4.toFixed(2)}   ζ(½+it) = ${z[0].toFixed(2)} ${z[1] >= 0 ? '+' : '−'} ${Math.abs(z[1]).toFixed(2)}i   |ζ| = ${mag.toFixed(3)}${nearZero}`;
        if ($('fourSlider')) $('fourSlider').value = T4.toFixed(1);
    }

    function stopFour() {
        clearInterval(timer4);
        timer4 = null;
        $('play').textContent = 'Play';
    }

    $('play').onclick = () => {
        if (timer4) return stopFour();
        $('play').textContent = 'Pause';
        timer4 = setInterval(() => {
            T4 = T4 >= 40 ? 0.5 : T4 + 0.1;
            drawFour(T4);
        }, 30);
    };

    if ($('fourSlider')) {
        $('fourSlider').oninput = e => {
            stopFour();
            drawFour(+e.target.value);
        };
    }

    function redrawAll() {
        drawOne(upTo);
        drawTwo(mark ? mark[0] : null, mark ? mark[1] : null);
        drawThree();
        drawFour(T4);
    }

    redrawAll();
    window.addEventListener('millennium:themechange', redrawAll);
})();
