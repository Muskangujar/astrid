/* Interactive HiDPI simulations for the other six Millennium Prize Problems */
(function () {
    const $ = id => document.getElementById(id);
    const col = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const W = 680, H = 310;

    function setupCanvas(id, w = W, h = H) {
        const c = $(id);
        if (!c) return null;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        c.width = w * dpr;
        c.height = h * dpr;
        const ctx = c.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { canvas: c, ctx, w, h };
    }

    const path = (ctx, pts) => {
        ctx.beginPath();
        pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.stroke();
    };
    const ring = (f, n = 96) => Array.from({ length: n + 1 }, (_, i) => f(i / n * Math.PI * 2));
    const torus = (u, v, a, cx = 340, cy = 155, R = 135, r0 = 52) => {
        const r = R + r0 * Math.cos(v);
        const x = r * Math.cos(u + a);
        const z = r * Math.sin(u + a);
        const y = r0 * Math.sin(v);
        return [cx + x, cy + y * 0.85 + z * 0.42];
    };
    function drawTorusMesh(ctx, a, alpha = 0.25) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = col('--a');
        for (let i = 0; i < 24; i++) path(ctx, ring(v => torus(i / 24 * Math.PI * 2, v, a), 36));
        for (let j = 0; j < 10; j++) path(ctx, ring(u => torus(u, j / 10 * Math.PI * 2, a), 60));
        ctx.restore();
    }

    const redrawFns = [];

    /* ---------------- 1. POINCARÉ CONJECTURE ---------------- */
    if ($('c_poincare')) {
        const c = setupCanvas('c_poincare');
        let t = 20; // 0..100
        let mode = 0; // 0 = sphere, 1 = torus
        const render = () => {
            const { ctx, w, h } = c;
            ctx.clearRect(0, 0, w, h);
            const prog = t / 100;
            if (mode === 0) {
                // Shaded sphere
                const cx = w / 2, cy = h / 2, R = 122;
                const grad = ctx.createRadialGradient(cx - 38, cy - 42, 12, cx, cy, R);
                grad.addColorStop(0, col('--a-soft'));
                grad.addColorStop(1, 'transparent');
                ctx.fillStyle = grad;
                ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

                ctx.strokeStyle = col('--a');
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

                // Latitude wireframes
                ctx.save();
                ctx.globalAlpha = 0.2;
                for (const lat of [-0.6, -0.3, 0, 0.3, 0.6]) {
                    const y = cy + R * lat;
                    const rr = R * Math.sqrt(1 - lat * lat);
                    path(ctx, ring(u => [cx + rr * Math.cos(u), y + rr * 0.26 * Math.sin(u)], 72));
                }
                ctx.restore();

                // Sliding loop
                const th = (1 - prog) * Math.PI / 2 + 0.025;
                const ly = cy - R * Math.cos(th);
                const lr = R * Math.sin(th);
                ctx.strokeStyle = col('--b');
                ctx.lineWidth = 4;
                path(ctx, ring(u => [cx + lr * Math.cos(u), ly + lr * 0.28 * Math.sin(u)], 90));

                ctx.fillStyle = col('--b');
                if (prog > 0.96) {
                    ctx.beginPath(); ctx.arc(cx, ly, 5, 0, Math.PI * 2); ctx.fill();
                }

                $('t_poincare').textContent = prog > 0.96
                    ? 'The loop shrunk to a single point! Every loop on a sphere can do this (π₁ = 0).'
                    : `Loop shrink progress: ${t}%. Keep shrinking it smoothly to the north pole.`;
            } else {
                drawTorusMesh(ctx, 0.35, 0.28);
                ctx.strokeStyle = col('--b');
                ctx.lineWidth = 4;
                const slide = prog * Math.PI * 2;
                path(ctx, ring(v => torus(slide, v, 0.35), 60));
                $('t_poincare').textContent = 'On a torus (doughnut), this loop hugs the tube. Sliding it only moves it around the ring; it can never shrink to a point without tearing.';
            }
            if ($('poincareSlider')) $('poincareSlider').value = String(t);
            if ($('poincareToggle')) $('poincareToggle').textContent = mode === 0 ? 'Switch to torus (doughnut)' : 'Switch to sphere';
        };
        $('poincareGrow').onclick = () => { t = Math.max(0, t - 20); render(); };
        $('poincareShrink').onclick = () => { t = Math.min(100, t + 20); render(); };
        $('poincareToggle').onclick = () => { mode = 1 - mode; render(); };
        if ($('poincareSlider')) $('poincareSlider').oninput = e => { t = +e.target.value; render(); };
        redrawFns.push(render);
        render();
    }

    /* ---------------- 3. NAVIER-STOKES ---------------- */
    if ($('c_navier')) {
        const c = setupCanvas('c_navier');
        let nu = 22; // 0..100
        let vort = [[230, 155, 1], [450, 155, -1]];
        const dots = Array.from({ length: 420 }, () => [Math.random() * W, Math.random() * H]);
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const updateText = () => {
            $('t_navier').textContent = `Viscosity ν = ${(nu / 100).toFixed(2)} • ${vort.length} whirlpool${vort.length === 1 ? '' : 's'}. ${nu > 60 ? 'Thick fluid quickly damps fast swirls.' : nu < 20 ? 'Low viscosity lets eddies stay tight and energetic.' : 'Click anywhere in the box to drop a new whirlpool.'}`;
            if ($('navierSlider')) $('navierSlider').value = String(nu);
        };

        const step = () => {
            const { ctx, w, h } = c;
            ctx.clearRect(0, 0, w, h);
            const visc = nu / 100;
            // Subtle vortex centers
            vort.forEach(([x, y, s]) => {
                ctx.save();
                ctx.strokeStyle = col(s > 0 ? '--a' : '--b');
                ctx.globalAlpha = 0.45;
                ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.stroke();
                ctx.restore();
            });
            // Advect tracers
            dots.forEach(p => {
                let u = 0, v = 0;
                vort.forEach(([x, y, s]) => {
                    const dx = p[0] - x, dy = p[1] - y;
                    const r2 = dx * dx + dy * dy + 220 + visc * 22000;
                    u -= s * dy * 480 / r2;
                    v += s * dx * 480 / r2;
                });
                const speed = Math.hypot(u, v);
                p[0] = (p[0] + u + w) % w;
                p[1] = (p[1] + v + h) % h;
                ctx.fillStyle = speed > 0.55 ? col('--b') : col('--a');
                ctx.fillRect(p[0], p[1], 3, 3);
            });
        };

        c.canvas.addEventListener('click', e => {
            const r = c.canvas.getBoundingClientRect();
            const x = (e.clientX - r.left) * W / r.width;
            const y = (e.clientY - r.top) * H / r.height;
            vort.push([x, y, vort.length % 2 ? -1 : 1]);
            if (vort.length > 6) vort.shift();
            updateText();
            if (reduceMotion) step();
        });

        $('navierThin').onclick = () => { nu = Math.max(0, nu - 20); updateText(); };
        $('navierThick').onclick = () => { nu = Math.min(100, nu + 20); updateText(); };
        $('navierReset').onclick = () => { vort = [[230, 155, 1], [450, 155, -1]]; updateText(); };
        if ($('navierSlider')) $('navierSlider').oninput = e => { nu = +e.target.value; updateText(); };

        updateText();
        step();
        redrawFns.push(() => { step(); updateText(); });
        if (!reduceMotion) {
            const loop = () => { step(); requestAnimationFrame(loop); };
            requestAnimationFrame(loop);
        }
    }

    /* ---------------- 4. BIRCH AND SWINNERTON-DYER ---------------- */
    if ($('c_bsd')) {
        const c = setupCanvas('c_bsd');
        const curves = [
            { a: -1, eq: 'y² = x³ − x', rank: 0, note: 'Stays low: only finitely many rational points (rank 0).' },
            { a: -25, eq: 'y² = x³ − 25x', rank: 1, note: 'Gradually climbs: infinitely many rational points (rank 1).' },
            { a: -82, eq: 'y² = x³ − 82x', rank: 2, note: 'Climbs faster: two independent families of rational points (rank 2).' }
        ];
        let N = 250, idx = 1;
        const render = () => {
            const { ctx, w, h } = c;
            ctx.clearRect(0, 0, w, h);
            const curve = curves[idx];
            const raw = [];
            let prod = 1;
            let maxLog = 2.2;
            for (let p = 3; p <= N; p += 2) {
                let pr = true;
                for (let q = 3; q * q <= p; q += 2) if (p % q === 0) { pr = false; break; }
                if (!pr || (2 * curve.a * curve.a * curve.a) % p === 0) continue;
                const sq = new Array(p).fill(0);
                for (let y = 0; y < p; y++) sq[(y * y) % p]++;
                let count = 1;
                for (let x = 0; x < p; x++) {
                    const rhs = (((x * x * x + curve.a * x) % p) + p) % p;
                    count += sq[rhs];
                }
                prod *= count / p;
                const lv = Math.log(prod + 1);
                if (lv > maxLog) maxLog = lv;
                raw.push([p, lv]);
            }
            const plotH = h - 86;
            const pts = raw.map(([p, lv]) => [46 + (p / N) * (w - 72), h - 38 - (lv / (maxLog * 1.12)) * plotH]);

            // Axes
            ctx.strokeStyle = col('--line-strong');
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(46, 20); ctx.lineTo(46, h - 38); ctx.lineTo(w - 22, h - 38);
            ctx.stroke();

            ctx.fillStyle = col('--ink-subtle');
            ctx.font = '12px monospace';
            ctx.fillText('ln(1 + ∏ Np/p)', 54, 30);
            ctx.fillText(`p = 3`, 42, h - 18);
            ctx.fillText(`p = ${N}`, w - 68, h - 18);

            // Curve title (right-aligned so it never clips)
            ctx.fillStyle = col('--ink');
            ctx.font = 'italic 400 16px "Source Serif 4", Georgia, serif';
            ctx.textAlign = 'right';
            ctx.fillText(`${curve.eq}  (rank ${curve.rank})`, w - 24, 32);
            ctx.textAlign = 'left';

            // Plot
            ctx.strokeStyle = col(idx === 0 ? '--a' : '--b');
            ctx.lineWidth = 2.6;
            path(ctx, pts);

            if (pts.length) {
                const last = pts[pts.length - 1];
                ctx.fillStyle = col(idx === 0 ? '--a' : '--b');
                ctx.beginPath(); ctx.arc(last[0], last[1], 5, 0, Math.PI * 2); ctx.fill();
            }

            $('t_bsd').textContent = `Curve ${curve.eq} up to p ≤ ${N} • Running product: ${prod.toFixed(2)}. ${curve.note}`;
            if ($('bsdSlider')) $('bsdSlider').value = String(N);
        };

        $('bsdLess').onclick = () => { N = Math.max(50, N - 50); render(); };
        $('bsdMore').onclick = () => { N = Math.min(600, N + 50); render(); };
        $('bsdNext').onclick = () => { idx = (idx + 1) % curves.length; render(); };
        if ($('bsdSlider')) $('bsdSlider').oninput = e => { N = +e.target.value; render(); };
        redrawFns.push(render);
        render();
    }

    /* ---------------- 5. YANG-MILLS & MASS GAP ---------------- */
    if ($('c_yang')) {
        const c = setupCanvas('c_yang');
        let mVal = 35; // 0..100
        let ph = 0;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const updateText = () => {
            const m = mVal / 25;
            $('t_yang').textContent = mVal > 0
                ? `Mass gap Δ = ${m.toFixed(2)}: every quantum excitation costs at least this much energy (short-range force).`
                : 'Δ = 0 (massless): arbitrarily long waves carry arbitrarily tiny energy (like light).';
            if ($('yangSlider')) $('yangSlider').value = String(mVal);
        };

        const draw = () => {
            const { ctx, w, h } = c;
            ctx.clearRect(0, 0, w, h);
            const m = mVal / 25;
            const omega = Math.sqrt(1 + m * m);

            // Baseline
            ctx.strokeStyle = col('--line-strong');
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(86, 150); ctx.lineTo(w - 24, 150); ctx.stroke();

            // Standing wave (analogy)
            const amp = 78;
            const pts = Array.from({ length: 141 }, (_, i) => {
                const x = 86 + i * ((w - 110) / 140);
                const y = 150 + amp * Math.sin(i / 140 * Math.PI * 2) * Math.cos(ph * omega);
                return [x, y];
            });
            ctx.strokeStyle = col('--a');
            ctx.lineWidth = 3;
            path(ctx, pts);

            // Energy floor gauge on the left
            const base = h - 36;
            const maxH = 220;
            const gapH = (m / 4) * maxH;

            ctx.fillStyle = col('--surface-soft');
            ctx.fillRect(28, base - maxH, 24, maxH);
            ctx.strokeStyle = col('--line-strong');
            ctx.strokeRect(28, base - maxH, 24, maxH);

            ctx.fillStyle = col('--b');
            ctx.fillRect(28, base - gapH, 24, gapH + 2);

            ctx.fillStyle = col('--ink');
            ctx.font = 'bold 12px monospace';
            ctx.fillText('E = 0', 18, base + 18);
            ctx.fillStyle = col('--b');
            ctx.fillText(`Δ=${m.toFixed(1)}`, 14, Math.max(20, base - gapH - 8));
            ctx.fillStyle = col('--ink-subtle');
            ctx.font = '11px "IBM Plex Mono", monospace';
            ctx.fillText('Massive wave oscillation frequency: ω = √(k² + Δ²)', 92, h - 18);
        };

        $('yangLess').onclick = () => { mVal = Math.max(0, mVal - 15); updateText(); if (reduceMotion) draw(); };
        $('yangMore').onclick = () => { mVal = Math.min(100, mVal + 15); updateText(); if (reduceMotion) draw(); };
        if ($('yangSlider')) $('yangSlider').oninput = e => { mVal = +e.target.value; updateText(); if (reduceMotion) draw(); };

        updateText();
        draw();
        redrawFns.push(draw);
        if (!reduceMotion) {
            const loop = () => { ph += 0.045; draw(); requestAnimationFrame(loop); };
            requestAnimationFrame(loop);
        }
    }

    /* ---------------- 6. P vs NP (Subset Sum) ---------------- */
    if ($('c_pnp')) {
        const c = setupCanvas('c_pnp');
        let n = 10;
        const render = () => {
            const { ctx, w, h } = c;
            ctx.clearRect(0, 0, w, h);
            const arr = Array.from({ length: n }, (_, i) => (i * 37 + 11) % 97 + 3);
            const target = arr.filter((_, i) => i % 3 !== 1).reduce((a, b) => a + b, 0);

            // Brute-force search (capped nicely so UI stays instant)
            let tries = 0, found = 0;
            const total = Math.pow(2, n) - 1;
            const limit = 1 << n;
            for (let m = 1; m < limit; m++) {
                tries++;
                let s = 0;
                for (let i = 0; i < n; i++) if ((m >> i) & 1) s += arr[i];
                if (s === target) { found = m; break; }
            }

            // Draw number tiles
            const cols = Math.min(10, n);
            const tileW = 56, tileH = 42, gap = 8;
            const startX = 24, startY = 46;
            ctx.fillStyle = col('--ink');
            ctx.font = '500 12px "IBM Plex Mono", monospace';
            ctx.fillText(`SUBSET SUM (n = ${n}): highlighted tiles sum to ${target}`, startX, 26);

            arr.forEach((v, i) => {
                const x = startX + (i % cols) * (tileW + gap);
                const y = startY + Math.floor(i / cols) * (tileH + gap);
                const hit = Boolean((found >> i) & 1);
                ctx.fillStyle = hit ? col('--b-soft') : col('--surface-soft');
                ctx.strokeStyle = hit ? col('--b') : col('--line-strong');
                ctx.lineWidth = hit ? 2.2 : 1.2;
                ctx.fillRect(x, y, tileW, tileH);
                ctx.strokeRect(x, y, tileW, tileH);
                ctx.fillStyle = hit ? col('--b') : col('--ink');
                ctx.font = '700 15px monospace';
                ctx.textAlign = 'center';
                ctx.fillText(String(v), x + tileW / 2, y + 26);
            });
            ctx.textAlign = 'left';

            // Growth comparison bar at bottom
            const barY = 195;
            const logCheck = n;
            const logSolve = total;
            const maxBar = w - 180;
            const checkW = Math.max(8, (Math.log2(logCheck + 1) / Math.log2(Math.pow(2, 18))) * maxBar);
            const solveW = Math.max(8, (Math.log2(logSolve + 1) / Math.log2(Math.pow(2, 18))) * maxBar);

            ctx.font = '500 11px "IBM Plex Mono", monospace';
            ctx.fillStyle = col('--ink-muted');
            ctx.fillText(`CHECK TIME: ${n} STEPS`, 24, barY - 6);
            ctx.fillStyle = col('--a');
            ctx.fillRect(24, barY, Math.min(maxBar, checkW), 14);

            ctx.fillStyle = col('--ink-muted');
            ctx.fillText(`SEARCH SPACE (2ⁿ − 1): ${total.toLocaleString()} SUBSETS (LOG SCALE)`, 24, barY + 42);
            ctx.fillStyle = col('--b');
            ctx.fillRect(24, barY + 48, Math.min(maxBar, solveW), 14);

            ctx.fillStyle = col('--ink');
            ctx.font = '700 13px monospace';
            ctx.fillText(`Target: ${target}`, w - 140, barY + 12);
            ctx.fillText(`Tries: ${tries.toLocaleString()}`, w - 140, barY + 58);

            $('t_pnp').textContent = `Brute force found a matching subset after ${tries.toLocaleString()} tries (out of ${total.toLocaleString()} possible). Verifying it took at most ${n} additions.`;
            if ($('pnpSlider')) $('pnpSlider').value = String(n);
        };

        $('pnpLess').onclick = () => { n = Math.max(4, n - 1); render(); };
        $('pnpMore').onclick = () => { n = Math.min(18, n + 1); render(); };
        if ($('pnpSlider')) $('pnpSlider').oninput = e => { n = +e.target.value; render(); };
        redrawFns.push(render);
        render();
    }

    /* ---------------- 7. HODGE CONJECTURE ---------------- */
    if ($('c_hodge')) {
        const c = setupCanvas('c_hodge');
        let angle = 55;
        let showFirst = true, showSecond = true;

        const render = () => {
            const { ctx, w, h } = c;
            ctx.clearRect(0, 0, w, h);
            const a = angle / 100;
            drawTorusMesh(ctx, a, 0.28);

            if (showFirst) {
                ctx.strokeStyle = col('--a');
                ctx.lineWidth = 4.2;
                path(ctx, ring(u => torus(u, 0, a), 90));
            }
            if (showSecond) {
                ctx.strokeStyle = col('--b');
                ctx.lineWidth = 4.2;
                path(ctx, ring(v => torus(0.85, v, a), 60));
            }

            ctx.fillStyle = col('--ink-subtle');
            ctx.font = '11px "IBM Plex Mono", monospace';
            ctx.fillText('Ochre: longitudinal cycle (around hole)  •  Vermilion: meridian cycle (around tube)', 18, h - 14);
            $('t_hodge').textContent = `Viewing angle ${angle}°: these two independent 1-cycles generate the torus's first homology group (drag canvas or use buttons to rotate).`;
        };

        $('hodgeLeft').onclick = () => { angle -= 25; render(); };
        $('hodgeRight').onclick = () => { angle += 25; render(); };
        $('hodgeCycle1').onclick = () => { showFirst = !showFirst; render(); };
        $('hodgeCycle2').onclick = () => { showSecond = !showSecond; render(); };

        let drag = false, lx = 0;
        c.canvas.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; });
        window.addEventListener('pointermove', e => {
            if (!drag) return;
            angle += Math.round((e.clientX - lx) * 0.6);
            lx = e.clientX;
            render();
        });
        window.addEventListener('pointerup', () => { drag = false; });

        redrawFns.push(render);
        render();
    }

    window.addEventListener('millennium:themechange', () => redrawFns.forEach(fn => fn()));
})();
