/* ==========================================================================
   Meteor Grid Background: zero-dependency 3D-projected Canvas engine
   Matches the exact palette & motion settings from the user's MeteorGrid demo:
   scan waves lifting a perspective grid of blocks, glowing walls, flying
   meteors, click-pulse shattering into glowing shards, parallax, bloom,
   vignette, and rise-in intro animation.
   ========================================================================== */
(function () {
    const SETTINGS = {
        // Colors
        background: '#060405',
        blocks: '#2d2a2e',
        glow: '#bb3414',
        scan: '#fbac2d',
        meteor: '#ee2301',
        shards: '#ff6a3d',

        // Shape & motion
        waves: 2,
        waveDuration: 8,
        waveWidth: 12,
        waveLift: 0.32,
        fieldHeight: 1.1,
        wallGlow: 0.35,
        meteorInterval: 3.6,
        meteorFlight: 2.2,
        pulseSpeed: 16,
        parallax: 0.8,
        bloom: 0.5,
        vignette: 0.45,
        meteors: true,
        clickPulse: true,

        // Options
        riseIn: true
    };

    const hexToRgb = hex => {
        const h = hex.replace('#', '');
        const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };

    const lerp = (a, b, t) => a + (b - a) * t;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const mixRgb = (a, b, t) => [
        Math.round(lerp(a[0], b[0], t)),
        Math.round(lerp(a[1], b[1], t)),
        Math.round(lerp(a[2], b[2], t))
    ];
    const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(3)})`;

    const cBg = hexToRgb(SETTINGS.background);
    const cBlock = hexToRgb(SETTINGS.blocks);
    const cGlow = hexToRgb(SETTINGS.glow);
    const cScan = hexToRgb(SETTINGS.scan);
    const cMeteor = hexToRgb(SETTINGS.meteor);
    const cShard = hexToRgb(SETTINGS.shards);

    const isLightMode = () => document.documentElement.getAttribute('data-theme') === 'light';
    const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function init() {
        if (document.getElementById('meteorGridCanvas')) return;

        // Canvas + ambient vignette/scrim layers
        const canvas = document.createElement('canvas');
        canvas.id = 'meteorGridCanvas';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.prepend(canvas);

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        // Grid dimensions (world space: dense, sleek micro-block perspective field)
        const COLS = 46;
        const ROWS = 26;
        const CELL = 0.98;
        const GAP = 0.11;
        const HALF_W = (COLS * CELL) / 2;
        const HALF_D = (ROWS * CELL) / 2;
        const MAX_RADIUS = Math.hypot(HALF_W * 0.78, HALF_D) * 1.1;

        // Seeded pseudo-random block heights for sleek low-profile terrain
        const blocks = [];
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const seed = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453;
                const rand = seed - Math.floor(seed);
                const seed2 = Math.sin(c * 39.346 + r * 11.135) * 24634.6345;
                const rand2 = seed2 - Math.floor(seed2);
                const x = (c - (COLS - 1) / 2) * CELL;
                const z = (r - (ROWS - 1) / 2) * CELL;
                const distFromCenter = Math.hypot(x, z) / MAX_RADIUS;
                const baseH = (0.16 + rand * 0.44) * SETTINGS.fieldHeight * (0.76 + distFromCenter * 0.4);
                blocks.push({
                    c, r, x, z,
                    dist: Math.hypot(x, z),
                    baseH,
                    phase: rand2 * Math.PI * 2,
                    delay: (r / ROWS) * 0.45 + rand * 0.35
                });
            }
        }
        // Sort back-to-front (largest z first; camera sits at negative z looking toward +z)
        blocks.sort((a, b) => b.z - a.z || Math.abs(b.x) - Math.abs(a.x));

        let width = 0, height = 0, dpr = 1;
        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            canvas.style.width = width + 'px';
            canvas.style.height = height + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();
        window.addEventListener('resize', resize, { passive: true });

        // Camera & mouse parallax state
        let mouseX = 0, mouseY = 0;
        let camX = 0, camY = 0;
        window.addEventListener('pointermove', e => {
            mouseX = (e.clientX / Math.max(1, width)) * 2 - 1;
            mouseY = (e.clientY / Math.max(1, height)) * 2 - 1;
        }, { passive: true });

        const CAM_DIST = 22;
        const CAM_ELEV = 8.5;
        const BASE_PITCH = Math.atan2(CAM_ELEV, CAM_DIST);

        // Projection helper (perspective 3D -> screen 2D, looking downward from (0, CAM_ELEV, -CAM_DIST) to origin)
        function project(wx, wy, wz) {
            const yaw = camX * 0.14 * SETTINGS.parallax;
            const pitch = BASE_PITCH + camY * 0.08 * SETTINGS.parallax;

            const cy = Math.cos(yaw), sy = Math.sin(yaw);
            const x = wx * cy - wz * sy;
            const z = wx * sy + wz * cy;

            const dy = wy - CAM_ELEV;
            const dz = z + CAM_DIST;

            // Rotate upward into camera frame so the ground center sits on screen
            const cp = Math.cos(pitch), sp = Math.sin(pitch);
            const ry = dy * cp + dz * sp;
            const rz = -dy * sp + dz * cp;

            if (rz <= 1.2) return null;
            const fov = Math.max(width * 0.72, height * 1.15);
            const scale = fov / rz;
            return {
                x: width * 0.5 + x * scale,
                y: height * 0.54 - ry * scale,
                z: rz,
                s: scale
            };
        }

        // Convert screen click accurately onto the y = 0.8 plane by inverse ray-plane intersection
        function screenToGround(sx, sy) {
            const yaw = camX * 0.14 * SETTINGS.parallax;
            const pitch = BASE_PITCH + camY * 0.08 * SETTINGS.parallax;
            const fov = Math.max(width * 0.72, height * 1.15);
            const ndx = (sx - width * 0.5) / fov;
            const ndy = (height * 0.54 - sy) / fov;

            const cp = Math.cos(pitch), sp = Math.sin(pitch);
            // Undo pitch rotation on ray direction (ndx, ndy, 1)
            const rdy = ndy * cp - sp;
            const rdz = ndy * sp + cp;
            const targetY = 0.8;
            const t = rdy < -0.05 ? (targetY - CAM_ELEV) / rdy : 26;
            const wx0 = ndx * clamp(t, 4, 48);
            const wz0 = rdz * clamp(t, 4, 48) - CAM_DIST;

            // Undo yaw
            const cy = Math.cos(-yaw), sy2 = Math.sin(-yaw);
            return {
                x: clamp(wx0 * cy - wz0 * sy2, -HALF_W, HALF_W),
                z: clamp(wx0 * sy2 + wz0 * cy, -HALF_D, HALF_D)
            };
        }

        // Active pulses, meteors, shards
        const pulses = [];
        const meteors = [];
        const shards = [];
        let meteorTimer = 1.2;

        function spawnMeteor() {
            const side = Math.random() < 0.5 ? -1 : 1;
            const startX = side * (HALF_W * 0.82 + Math.random() * 4);
            const startZ = -4 + Math.random() * 14;
            const startY = 11.5 + Math.random() * 4;
            const endX = (Math.random() - 0.5) * 14;
            const endZ = -3 + Math.random() * 10;
            const endY = 0.8 + Math.random() * 1.1;
            meteors.push({
                sx: startX, sy: startY, sz: startZ,
                ex: endX, ey: endY, ez: endZ,
                x: startX, y: startY, z: startZ,
                age: 0,
                dur: SETTINGS.meteorFlight * (0.85 + Math.random() * 0.3),
                trail: []
            });
        }

        function shatterMeteor(m) {
            const count = 22;
            for (let i = 0; i < count; i++) {
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.random() * Math.PI * 0.7;
                const spd = 4 + Math.random() * 11;
                shards.push({
                    x: m.x, y: m.y, z: m.z,
                    vx: Math.cos(theta) * Math.sin(phi) * spd,
                    vy: Math.cos(phi) * spd * 0.85 + 2.5,
                    vz: Math.sin(theta) * Math.sin(phi) * spd,
                    age: 0,
                    life: 0.75 + Math.random() * 0.85,
                    size: 0.14 + Math.random() * 0.24,
                    spin: Math.random() * Math.PI * 2,
                    vSpin: (Math.random() - 0.5) * 12
                });
            }
            // Add secondary ring flash
            pulses.push({
                x: m.x, z: m.z,
                radius: 0.4,
                maxRadius: 6.5,
                speed: 14,
                isBurst: true
            });
        }

        // Click anywhere (except interactive inputs/buttons/links/lab canvases) to send a pulse
        if (SETTINGS.clickPulse) {
            document.addEventListener('pointerdown', e => {
                if (isLightMode()) return;
                if (e.target.closest('button, a, input, select, textarea, label, .lab')) return;
                const pt = screenToGround(e.clientX, e.clientY);
                pulses.push({
                    x: pt.x, z: pt.z,
                    radius: 0.2,
                    maxRadius: MAX_RADIUS * 1.65,
                    speed: SETTINGS.pulseSpeed,
                    isBurst: false
                });
            });
        }

        // Draw a single 3D box with top, front, and side faces
        function drawBlock(b, h, glowAmt, scanAmt) {
            const hs = (CELL - GAP) * 0.5;
            const x0 = b.x - hs, x1 = b.x + hs;
            const z0 = b.z - hs, z1 = b.z + hs;

            const t0 = project(x0, h, z0);
            const t1 = project(x1, h, z0);
            const t2 = project(x1, h, z1);
            const t3 = project(x0, h, z1);
            const b0 = project(x0, 0, z0);
            const b1 = project(x1, 0, z0);
            const b2 = project(x1, 0, z1);
            const b3 = project(x0, 0, z1);
            if (!t0 || !t1 || !t2 || !t3 || !b0 || !b1 || !b2 || !b3) return;
            if ((b1.x < -80 && b2.x < -80) || (b0.x > width + 80 && b3.x > width + 80)) return;
            if (Math.min(t0.y, t1.y, t2.y, t3.y) > height + 80) return;

            const totalGlow = clamp(glowAmt + scanAmt * 0.9, 0, 1);
            const wallFactor = clamp(totalGlow * SETTINGS.wallGlow * 2.2, 0, 1);

            // Top face color
            let topRgb = mixRgb(cBlock, cGlow, glowAmt * 0.45);
            topRgb = mixRgb(topRgb, cScan, scanAmt * 0.78);
            const topLight = mixRgb(topRgb, [255, 255, 255], scanAmt * 0.22);

            // Left / right side faces
            const sideDark = [cBlock[0] * 0.58, cBlock[1] * 0.58, cBlock[2] * 0.58];
            const frontDark = [cBlock[0] * 0.74, cBlock[1] * 0.74, cBlock[2] * 0.74];
            const sideRgb = mixRgb(mixRgb(sideDark, cGlow, wallFactor * 0.95), cScan, scanAmt * 0.5);
            const frontRgb = mixRgb(mixRgb(frontDark, cGlow, wallFactor * 0.8), cScan, scanAmt * 0.65);

            // Front face (facing camera at z0)
            ctx.fillStyle = rgba(frontRgb, 0.96);
            ctx.beginPath();
            ctx.moveTo(t0.x, t0.y);
            ctx.lineTo(t1.x, t1.y);
            ctx.lineTo(b1.x, b1.y);
            ctx.lineTo(b0.x, b0.y);
            ctx.closePath();
            ctx.fill();

            // Side face depending on horizontal side of center
            if (b.x > 0.2) {
                ctx.fillStyle = rgba(sideRgb, 0.95);
                ctx.beginPath();
                ctx.moveTo(t0.x, t0.y);
                ctx.lineTo(t3.x, t3.y);
                ctx.lineTo(b3.x, b3.y);
                ctx.lineTo(b0.x, b0.y);
                ctx.closePath();
                ctx.fill();
            } else if (b.x < -0.2) {
                ctx.fillStyle = rgba(sideRgb, 0.95);
                ctx.beginPath();
                ctx.moveTo(t1.x, t1.y);
                ctx.lineTo(t2.x, t2.y);
                ctx.lineTo(b2.x, b2.y);
                ctx.lineTo(b1.x, b1.y);
                ctx.closePath();
                ctx.fill();
            }

            // Top face
            ctx.fillStyle = rgba(topLight, 0.97);
            ctx.beginPath();
            ctx.moveTo(t0.x, t0.y);
            ctx.lineTo(t1.x, t1.y);
            ctx.lineTo(t2.x, t2.y);
            ctx.lineTo(t3.x, t3.y);
            ctx.closePath();
            ctx.fill();

            // Subtle glowing edge outline when energized by a scan wave or pulse
            if (totalGlow > 0.08) {
                const edgeRgb = mixRgb(cGlow, cScan, clamp(scanAmt * 1.2, 0, 1));
                ctx.strokeStyle = rgba(edgeRgb, totalGlow * 0.72);
                ctx.lineWidth = 0.8 + scanAmt * 1.1;
                ctx.stroke();
            } else {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
                ctx.lineWidth = 0.5;
                ctx.stroke();
            }
        }

        // Render frame
        let lastTime = performance.now();
        let elapsed = 0;

        function render(now) {
            const dt = Math.min(0.05, (now - lastTime) / 1000);
            lastTime = now;

            if (isLightMode()) {
                // Keep canvas softly cleared in light mode so light-theme text stays crisp
                ctx.fillStyle = '#f6f2ed';
                ctx.fillRect(0, 0, width, height);
                if (!reduceMotion()) requestAnimationFrame(render);
                return;
            }

            elapsed += dt;
            camX = lerp(camX, mouseX, clamp(dt * 4.2, 0, 1));
            camY = lerp(camY, mouseY, clamp(dt * 4.2, 0, 1));

            // Background fill
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = SETTINGS.background;
            ctx.fillRect(0, 0, width, height);

            // Subtle horizon ember halo
            const hGrad = ctx.createRadialGradient(
                width * 0.5 + camX * 40, height * 0.28 + camY * 18, 20,
                width * 0.5, height * 0.35, Math.max(width, height) * 0.72
            );
            hGrad.addColorStop(0, rgba(cGlow, 0.20 * SETTINGS.bloom * 1.4));
            hGrad.addColorStop(0.45, rgba(cGlow, 0.06));
            hGrad.addColorStop(1, 'rgba(6,4,5,0)');
            ctx.fillStyle = hGrad;
            ctx.fillRect(0, 0, width, height);

            // Update pulses
            for (let i = pulses.length - 1; i >= 0; i--) {
                const p = pulses[i];
                p.radius += p.speed * dt;
                if (p.radius > p.maxRadius) pulses.splice(i, 1);
            }

            // Compute wave positions (sweeping radial rings, offset so waves glow immediately on load)
            const waveRadii = [];
            for (let w = 0; w < SETTINGS.waves; w++) {
                const t = ((elapsed / SETTINGS.waveDuration) + 0.25 + w / SETTINGS.waves) % 1;
                waveRadii.push(t * (MAX_RADIUS + SETTINGS.waveWidth));
            }

            // Draw grid blocks
            for (let i = 0; i < blocks.length; i++) {
                const b = blocks[i];
                // Rise-in ease
                let rise = 1;
                if (SETTINGS.riseIn && elapsed < 2.2) {
                    const rt = clamp((elapsed - b.delay) / 0.9, 0, 1);
                    rise = 1 - Math.pow(1 - rt, 3);
                }

                // Scan wave influence
                let glowAmt = 0;
                let scanAmt = 0;
                for (let w = 0; w < waveRadii.length; w++) {
                    const d = Math.abs(b.dist - waveRadii[w]);
                    if (d < SETTINGS.waveWidth * 0.5) {
                        const n = 1 - d / (SETTINGS.waveWidth * 0.5);
                        const smooth = n * n * (3 - 2 * n);
                        glowAmt = Math.max(glowAmt, smooth * 0.85);
                        const crest = Math.exp(-Math.pow(d / 1.35, 2));
                        scanAmt = Math.max(scanAmt, crest);
                    }
                }

                // Click pulse influence
                let pulseLift = 0;
                for (let p = 0; p < pulses.length; p++) {
                    const pu = pulses[p];
                    const d = Math.abs(Math.hypot(b.x - pu.x, b.z - pu.z) - pu.radius);
                    const widthP = pu.isBurst ? 2.4 : 3.6;
                    if (d < widthP) {
                        const fade = 1 - pu.radius / pu.maxRadius;
                        const n = 1 - d / widthP;
                        const amp = n * n * fade;
                        pulseLift = Math.max(pulseLift, amp * (pu.isBurst ? 0.55 : 1.05));
                        scanAmt = Math.max(scanAmt, amp * (pu.isBurst ? 0.8 : 1.15));
                        glowAmt = Math.max(glowAmt, amp);
                    }
                }

                // Subtle idle breathing
                const breathe = Math.sin(elapsed * 1.15 + b.phase) * 0.025;
                const liftedH = Math.max(0.05, (b.baseH + breathe + (glowAmt * SETTINGS.waveLift * 2.4) + pulseLift * 0.6) * rise);
                drawBlock(b, liftedH, glowAmt, scanAmt);
            }

            // Additive bloom pass for meteors, pulses, and shards
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';

            // Draw click pulse ground rings
            for (let i = 0; i < pulses.length; i++) {
                const p = pulses[i];
                const alpha = (1 - p.radius / p.maxRadius) * (p.isBurst ? 0.55 : 0.72);
                const segs = 48;
                ctx.strokeStyle = rgba(p.isBurst ? cShard : cScan, alpha);
                ctx.lineWidth = p.isBurst ? 1.8 : 2.6;
                ctx.beginPath();
                let started = false;
                for (let s = 0; s <= segs; s++) {
                    const a = (s / segs) * Math.PI * 2;
                    const pt = project(p.x + Math.cos(a) * p.radius, 1.35, p.z + Math.sin(a) * p.radius);
                    if (!pt) continue;
                    if (!started) { ctx.moveTo(pt.x, pt.y); started = true; }
                    else ctx.lineTo(pt.x, pt.y);
                }
                ctx.stroke();
            }

            // Update & draw meteors
            if (SETTINGS.meteors) {
                meteorTimer -= dt;
                if (meteorTimer <= 0) {
                    spawnMeteor();
                    meteorTimer = SETTINGS.meteorInterval * (0.7 + Math.random() * 0.6);
                }

                for (let i = meteors.length - 1; i >= 0; i--) {
                    const m = meteors[i];
                    m.age += dt;
                    const u = m.age / m.dur;
                    m.x = lerp(m.sx, m.ex, u);
                    m.y = lerp(m.sy, m.ey, u) - Math.sin(u * Math.PI) * 0.8;
                    m.z = lerp(m.sz, m.ez, u);
                    m.trail.push({ x: m.x, y: m.y, z: m.z });
                    if (m.trail.length > 22) m.trail.shift();

                    // Check collision with active user pulse -> shatter mid-flight!
                    let shattered = false;
                    for (let p = 0; p < pulses.length; p++) {
                        const pu = pulses[p];
                        if (pu.isBurst) continue;
                        const dist = Math.hypot(m.x - pu.x, m.z - pu.z);
                        if (Math.abs(dist - pu.radius) < 3.4) {
                            shatterMeteor(m);
                            meteors.splice(i, 1);
                            shattered = true;
                            break;
                        }
                    }
                    if (shattered) continue;

                    // Impact shatter at end of flight
                    if (u >= 1) {
                        shatterMeteor(m);
                        meteors.splice(i, 1);
                        continue;
                    }

                    // Fiery trail
                    for (let t = 1; t < m.trail.length; t++) {
                        const p0 = project(m.trail[t - 1].x, m.trail[t - 1].y, m.trail[t - 1].z);
                        const p1 = project(m.trail[t].x, m.trail[t].y, m.trail[t].z);
                        if (!p0 || !p1) continue;
                        const f = t / m.trail.length;
                        const trailRgb = mixRgb(cMeteor, cScan, f * 0.65);
                        ctx.strokeStyle = rgba(trailRgb, f * 0.9);
                        ctx.lineWidth = Math.max(1, f * 0.34 * p1.s);
                        ctx.lineCap = 'round';
                        ctx.beginPath();
                        ctx.moveTo(p0.x, p0.y);
                        ctx.lineTo(p1.x, p1.y);
                        ctx.stroke();
                    }

                    // Glowing meteor head + bloom halo
                    const head = project(m.x, m.y, m.z);
                    if (head) {
                        const r = Math.max(8, 1.35 * head.s * (0.7 + SETTINGS.bloom));
                        const grad = ctx.createRadialGradient(head.x, head.y, 1, head.x, head.y, r);
                        grad.addColorStop(0, 'rgba(255,245,220,0.98)');
                        grad.addColorStop(0.28, rgba(cScan, 0.85));
                        grad.addColorStop(0.6, rgba(cMeteor, 0.42));
                        grad.addColorStop(1, 'rgba(238,35,1,0)');
                        ctx.fillStyle = grad;
                        ctx.beginPath();
                        ctx.arc(head.x, head.y, r, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }

            // Update & draw shards
            for (let i = shards.length - 1; i >= 0; i--) {
                const s = shards[i];
                s.age += dt;
                if (s.age >= s.life) {
                    shards.splice(i, 1);
                    continue;
                }
                s.vy -= 14.5 * dt;
                s.x += s.vx * dt;
                s.y += s.vy * dt;
                s.z += s.vz * dt;
                if (s.y < 0.25) { s.y = 0.25; s.vy *= -0.35; s.vx *= 0.7; s.vz *= 0.7; }
                s.spin += s.vSpin * dt;

                const pt = project(s.x, s.y, s.z);
                if (!pt) continue;
                const alpha = Math.pow(1 - s.age / s.life, 1.4);
                const rad = Math.max(1.8, s.size * pt.s);
                ctx.save();
                ctx.translate(pt.x, pt.y);
                ctx.rotate(s.spin);
                ctx.fillStyle = rgba(mixRgb(cShard, cScan, alpha * 0.5), alpha);
                ctx.fillRect(-rad, -rad * 0.45, rad * 2, rad * 0.9);
                ctx.restore();
            }

            ctx.restore();

            // Soft vignette matching vignette: 0.45
            if (SETTINGS.vignette > 0) {
                const vGrad = ctx.createRadialGradient(
                    width * 0.5, height * 0.5, Math.min(width, height) * 0.28,
                    width * 0.5, height * 0.5, Math.max(width, height) * 0.78
                );
                vGrad.addColorStop(0, 'rgba(6,4,5,0)');
                vGrad.addColorStop(1, `rgba(6,4,5,${clamp(SETTINGS.vignette * 1.15, 0, 0.92).toFixed(3)})`);
                ctx.fillStyle = vGrad;
                ctx.fillRect(0, 0, width, height);
            }

            if (!reduceMotion()) {
                requestAnimationFrame(render);
            }
        }

        // Kick off one meteor quickly if motion is enabled so the hero feels alive immediately
        if (SETTINGS.meteors && !reduceMotion()) {
            setTimeout(spawnMeteor, 650);
        }
        requestAnimationFrame(render);

        // Redraw single frame when user toggles theme while reduced motion is on
        window.addEventListener('millennium:themechange', () => {
            if (reduceMotion()) render(performance.now());
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
