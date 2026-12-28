/**
 * Motion Animation & Interactive Background Engine
 * Uses the installed `motion` library (window.Motion) to drive splash reveals,
 * scroll-linked timelines, viewport staggers, tactile hover/press springs,
 * 3D pointer tilt, and responsive kinetic canvas backgrounds.
 */
(function () {
    "use strict";

    function ensureBackgroundLayers() {
        if (!document.getElementById("scroll-progress")) {
            const bar = document.createElement("div");
            bar.id = "scroll-progress";
            bar.setAttribute("aria-hidden", "true");
            document.body.prepend(bar);
        }

        if (!document.querySelector(".bg-atmosphere")) {
            const atmosphere = document.createElement("div");
            atmosphere.className = "bg-atmosphere";
            atmosphere.setAttribute("aria-hidden", "true");
            atmosphere.innerHTML = [
                '<div class="bg-grid-overlay"></div>',
                '<div class="bg-orb bg-orb-1"></div>',
                '<div class="bg-orb bg-orb-2"></div>',
                '<div class="bg-orb bg-orb-3"></div>'
            ].join("");

            const aura = document.createElement("div");
            aura.className = "bg-cursor-aura";
            aura.setAttribute("aria-hidden", "true");

            const vignette = document.createElement("div");
            vignette.className = "bg-vignette";
            vignette.setAttribute("aria-hidden", "true");

            const canvas = document.getElementById("bg-canvas");
            if (canvas && canvas.parentNode) {
                canvas.after(atmosphere, aura, vignette);
            } else {
                document.body.prepend(atmosphere, aura, vignette);
            }
        }
    }

    function createReducedMotionFallback(mode) {
        const body = document.body;
        body.classList.remove("no-scroll");
        const splash = document.getElementById("splash-screen");
        if (splash) splash.remove();

        document.querySelectorAll(".reveal").forEach((el) => {
            el.classList.add("active");
            el.style.opacity = "1";
            el.style.transform = "none";
        });

        document.querySelectorAll(".hero-content, .hero-image-wrapper").forEach((el) => {
            el.style.opacity = "1";
            el.style.transform = "none";
        });

        setupMobileMenuSimple();
        setupStaticCanvas(mode);
    }

    function setupMobileMenuSimple() {
        const mobileMenu = document.getElementById("mobile-menu");
        const navLinks = document.querySelector(".nav-links");
        if (!mobileMenu || !navLinks) return;

        mobileMenu.addEventListener("click", () => {
            const active = navLinks.classList.toggle("active");
            mobileMenu.classList.toggle("active", active);
            if (active) {
                navLinks.style.opacity = "1";
                navLinks.querySelectorAll("a").forEach((a) => {
                    a.style.opacity = "1";
                    a.style.transform = "none";
                });
            } else {
                navLinks.style.opacity = "";
            }
        });

        navLinks.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => {
                navLinks.classList.remove("active");
                mobileMenu.classList.remove("active");
                navLinks.style.opacity = "";
            });
        });
    }

    function setupStaticCanvas(mode) {
        const canvas = document.getElementById("bg-canvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const width = window.innerWidth;
        const height = window.innerHeight;
        canvas.width = width;
        canvas.height = height;

        ctx.fillStyle = mode === "software" ? "#020502" : "#242423";
        ctx.fillRect(0, 0, width, height);

        const spacing = 45;
        for (let x = 0; x < width + spacing; x += spacing) {
            for (let y = 0; y < height + spacing; y += spacing) {
                ctx.fillStyle = mode === "software" ? "rgba(85, 166, 48, 0.16)" : "rgba(207, 219, 213, 0.14)";
                if (mode === "software") {
                    ctx.fillRect(x, y, 2, 2);
                } else {
                    ctx.beginPath();
                    ctx.arc(x, y, 1.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
    }

    function initCanvasEngine(mode, M, pointerState, scrollState) {
        const canvas = document.getElementById("bg-canvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let width = window.innerWidth;
        let height = window.innerHeight;
        let dpr = Math.min(window.devicePixelRatio || 1, 2);

        function resizeCanvas() {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            canvas.style.width = width + "px";
            canvas.style.height = height + "px";
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        let lastWidth = window.innerWidth;
        let lastHeight = window.innerHeight;
        window.addEventListener("resize", () => {
            if (window.innerWidth !== lastWidth || Math.abs(window.innerHeight - lastHeight) > 120) {
                resizeCanvas();
                lastWidth = window.innerWidth;
                lastHeight = window.innerHeight;
            }
        });
        resizeCanvas();

        const ripples = [];
        window.addEventListener("pointerdown", (e) => {
            if (e.button !== 0) return;
            ripples.push({
                x: e.clientX,
                y: e.clientY,
                radius: 0,
                alpha: 1,
                born: performance.now()
            });
            if (ripples.length > 5) ripples.shift();
        }, { passive: true });

        // Floating ambient motes (portfolio) or data streaks (software)
        const motes = Array.from({ length: mode === "software" ? 20 : 28 }, (_, idx) => ({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: mode === "software" ? (Math.random() * 0.8 + 0.4) * (idx % 2 === 0 ? 1 : -1) : (Math.random() - 0.5) * 0.28,
            vy: mode === "software" ? 0 : -(Math.random() * 0.35 + 0.1),
            size: mode === "software" ? Math.random() * 46 + 24 : Math.random() * 2 + 0.8,
            alpha: mode === "software" ? Math.random() * 0.22 + 0.08 : Math.random() * 0.35 + 0.1,
            gold: idx % 3 === 0
        }));

        const palette = ["#007f5f", "#2b9348", "#55a630", "#80b918", "#aacc00", "#bfd200", "#d4d700", "#dddf00", "#eeef20", "#ffff3f"];
        let time = 0;
        let rafId = null;

        function drawFrame(now) {
            if (document.hidden) {
                rafId = requestAnimationFrame(drawFrame);
                return;
            }

            ctx.clearRect(0, 0, width, height);
            ctx.fillStyle = mode === "software" ? "#020502" : "#242423";
            ctx.fillRect(0, 0, width, height);

            const scrollBoost = Math.min(Math.abs(scrollState.velocity) * 0.00018, 0.06);
            const scrollShift = scrollState.progress * 140;
            time += (mode === "software" ? 0.028 : 0.022) + scrollBoost;

            const px = pointerState.springX.get();
            const py = pointerState.springY.get();
            const hasPointer = pointerState.active && px > -200 && py > -200;

            // Prune expired ripples
            for (let r = ripples.length - 1; r >= 0; r--) {
                const rip = ripples[r];
                rip.radius += 7.5;
                rip.alpha *= 0.965;
                if (rip.alpha < 0.03 || rip.radius > Math.max(width, height) * 0.85) {
                    ripples.splice(r, 1);
                }
            }

            const spacing = width < 640 ? 48 : 44;
            const cols = Math.ceil(width / spacing) + 2;
            const rows = Math.ceil(height / spacing) + 2;
            const energized = [];

            for (let i = -1; i < cols; i++) {
                for (let j = -1; j < rows; j++) {
                    const cx = i * spacing;
                    const cy = j * spacing;

                    let xOffset;
                    let yOffset;
                    if (mode === "software") {
                        xOffset = Math.sin(time + cy * 0.09) * 5;
                        yOffset = Math.cos(time + cx * 0.09) * 5;
                    } else {
                        xOffset = Math.sin(time + cy * 0.045) * 14;
                        yOffset = Math.cos(time + cx * 0.045) * 14;
                    }

                    let x = cx + xOffset;
                    let y = cy + yOffset - (scrollShift % spacing);
                    if (y < -spacing) y += (rows + 1) * spacing;

                    let pointerEnergy = 0;
                    if (hasPointer) {
                        const dx = x - px;
                        const dy = y - py;
                        const dist = Math.hypot(dx, dy);
                        const influenceRadius = mode === "software" ? 190 : 180;
                        if (dist < influenceRadius && dist > 0.01) {
                            pointerEnergy = 1 - dist / influenceRadius;
                            const push = pointerEnergy * (mode === "software" ? 12 : 20);
                            x += (dx / dist) * push;
                            y += (dy / dist) * push;
                        }
                    }

                    let rippleEnergy = 0;
                    for (let r = 0; r < ripples.length; r++) {
                        const rip = ripples[r];
                        const rDist = Math.hypot(x - rip.x, y - rip.y);
                        const band = Math.abs(rDist - rip.radius);
                        if (band < 48) {
                            rippleEnergy = Math.max(rippleEnergy, (1 - band / 48) * rip.alpha);
                        }
                    }

                    const waveVal = Math.sin(cx * (mode === "software" ? 0.009 : 0.005) + time) +
                        Math.cos(cy * (mode === "software" ? 0.009 : 0.005) + time);

                    if (mode === "software") {
                        const energy = Math.min(1, pointerEnergy + rippleEnergy);
                        const size = Math.abs(waveVal) * 1.45 + 0.9 + energy * 2.2;
                        const opacity = Math.min(0.95, Math.abs(waveVal) * 0.36 + 0.06 + energy * 0.55);

                        const normalizedWave = (Math.sin(cx * 0.005 - time) + 1) / 2;
                        let colorIndex = Math.floor(normalizedWave * palette.length);
                        if (energy > 0.35) {
                            colorIndex = Math.min(palette.length - 1, colorIndex + 3);
                        }
                        colorIndex = Math.max(0, Math.min(palette.length - 1, colorIndex));

                        ctx.fillStyle = palette[colorIndex];
                        ctx.globalAlpha = opacity;

                        const binaryTrigger = energy > 0.45 || (Math.sin(i * 12.9898 + j * 78.233 + Math.floor(time * 3)) > 0.96);
                        if (binaryTrigger) {
                            ctx.font = energy > 0.45 ? "10px 'Fira Code', monospace" : "8px 'Fira Code', monospace";
                            const bit = ((i + j + Math.floor(time * 2)) % 2 === 0) ? "1" : "0";
                            ctx.fillText(bit, x - 2, y + 3);
                        } else {
                            ctx.fillRect(x - size / 2, y - size / 2, size, size);
                        }

                        if (pointerEnergy > 0.38 && energized.length < 32) {
                            energized.push({ x, y, energy: pointerEnergy });
                        }
                    } else {
                        const energy = Math.min(1, pointerEnergy + rippleEnergy);
                        const size = Math.abs(waveVal) * 1.4 + 1.15 + energy * 2.1;
                        const opacity = Math.min(0.9, Math.abs(waveVal) * 0.34 + 0.14 + energy * 0.48);

                        if (energy > 0.25 || waveVal > 0.55) {
                            ctx.fillStyle = `rgba(245, 203, 92, ${opacity})`;
                        } else if (waveVal < -0.5) {
                            ctx.fillStyle = `rgba(232, 237, 223, ${opacity})`;
                        } else {
                            ctx.fillStyle = `rgba(207, 219, 213, ${opacity})`;
                        }

                        ctx.beginPath();
                        ctx.arc(x, y, size, 0, Math.PI * 2);
                        ctx.fill();

                        if (pointerEnergy > 0.35 && energized.length < 30) {
                            energized.push({ x, y, energy: pointerEnergy });
                        }
                    }
                }
            }

            ctx.globalAlpha = 1;

            // Constellation / Circuit links around the spring-tracked cursor
            if (energized.length > 1) {
                ctx.lineWidth = 0.8;
                for (let a = 0; a < energized.length; a++) {
                    for (let b = a + 1; b < energized.length; b++) {
                        const p1 = energized[a];
                        const p2 = energized[b];
                        const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
                        if (d < 90) {
                            const alpha = (1 - d / 90) * Math.min(p1.energy, p2.energy) * (mode === "software" ? 0.45 : 0.35);
                            ctx.strokeStyle = mode === "software"
                                ? `rgba(170, 204, 0, ${alpha})`
                                : `rgba(245, 203, 92, ${alpha})`;
                            ctx.beginPath();
                            ctx.moveTo(p1.x, p1.y);
                            if (mode === "software") {
                                ctx.lineTo(p2.x, p1.y);
                                ctx.lineTo(p2.x, p2.y);
                            } else {
                                ctx.lineTo(p2.x, p2.y);
                            }
                            ctx.stroke();
                        }
                    }
                }
            }

            // Ambient cinema motes or horizontal cyber pulse streaks
            for (let m = 0; m < motes.length; m++) {
                const mote = motes[m];
                mote.x += mote.vx;
                mote.y += mote.vy;

                if (mote.x > width + 60) mote.x = -60;
                if (mote.x < -60) mote.x = width + 60;
                if (mote.y < -20) {
                    mote.y = height + 20;
                    mote.x = Math.random() * width;
                }

                if (mode === "software") {
                    const grad = ctx.createLinearGradient(mote.x, mote.y, mote.x + mote.size, mote.y);
                    grad.addColorStop(0, "rgba(85, 166, 48, 0)");
                    grad.addColorStop(0.5, `rgba(170, 204, 0, ${mote.alpha})`);
                    grad.addColorStop(1, "rgba(170, 204, 0, 0)");
                    ctx.strokeStyle = grad;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(mote.x, mote.y);
                    ctx.lineTo(mote.x + mote.size, mote.y);
                    ctx.stroke();
                } else {
                    ctx.fillStyle = mote.gold
                        ? `rgba(245, 203, 92, ${mote.alpha})`
                        : `rgba(232, 237, 223, ${mote.alpha * 0.65})`;
                    ctx.beginPath();
                    ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // Soft ripple ring visual accent
            for (let r = 0; r < ripples.length; r++) {
                const rip = ripples[r];
                ctx.strokeStyle = mode === "software"
                    ? `rgba(170, 204, 0, ${rip.alpha * 0.25})`
                    : `rgba(245, 203, 92, ${rip.alpha * 0.22})`;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
                ctx.stroke();
            }

            rafId = requestAnimationFrame(drawFrame);
        }

        rafId = requestAnimationFrame(drawFrame);
        return () => {
            if (rafId) cancelAnimationFrame(rafId);
        };
    }

    function initBackgroundMotion(mode, M) {
        const { animate, scroll, motionValue, springValue } = M;

        // Scroll progress hairline
        const progressEl = document.getElementById("scroll-progress");
        if (progressEl) {
            scroll(animate(progressEl, { scaleX: [0, 1] }, { ease: "linear" }));
        }

        // Scroll parallax on ambient grid & glow
        const gridEl = document.querySelector(".bg-grid-overlay");
        if (gridEl) {
            scroll(animate(gridEl, { y: [0, -80], opacity: [0.45, 0.25] }, { ease: "linear" }));
        }

        const heroGlow = document.querySelector(".ambient-glow");
        if (heroGlow) {
            animate(
                heroGlow,
                { scale: [0.94, 1.08], opacity: [0.65, 1] },
                { duration: 5.5, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }
            );
        }

        // Drifting background orbs
        const orb1 = document.querySelector(".bg-orb-1");
        const orb2 = document.querySelector(".bg-orb-2");
        const orb3 = document.querySelector(".bg-orb-3");
        if (orb1) {
            animate(
                orb1,
                { x: [0, -35, 18, 0], y: [0, 28, -16, 0], scale: [1, 1.12, 0.96, 1] },
                { duration: 16, repeat: Infinity, ease: "easeInOut" }
            );
        }
        if (orb2) {
            animate(
                orb2,
                { x: [0, 42, -18, 0], y: [0, -32, 20, 0], scale: [1, 0.94, 1.1, 1] },
                { duration: 20, repeat: Infinity, ease: "easeInOut" }
            );
        }
        if (orb3) {
            animate(
                orb3,
                { x: [0, -24, 24, 0], y: [0, -24, 18, 0], opacity: [0.12, 0.22, 0.12] },
                { duration: 14, repeat: Infinity, ease: "easeInOut" }
            );
        }

        // Spring-damped global pointer tracker + cursor aura
        const rawX = motionValue(window.innerWidth * 0.5);
        const rawY = motionValue(window.innerHeight * 0.4);
        const springX = springValue(rawX, { stiffness: 150, damping: 24, mass: 0.45 });
        const springY = springValue(rawY, { stiffness: 150, damping: 24, mass: 0.45 });
        const pointerState = { springX, springY, active: false };

        const aura = document.querySelector(".bg-cursor-aura");
        const isFinePointer = window.matchMedia("(pointer: fine)").matches;

        if (aura && isFinePointer) {
            const syncAura = () => {
                aura.style.transform = `translate3d(${springX.get()}px, ${springY.get()}px, 0)`;
            };
            springX.on("change", syncAura);
            springY.on("change", syncAura);

            window.addEventListener("pointermove", (e) => {
                if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
                if (!pointerState.active) {
                    pointerState.active = true;
                    animate(aura, { opacity: 0.9 }, { duration: 0.35 });
                }
                rawX.set(e.clientX);
                rawY.set(e.clientY);
            }, { passive: true });

            document.addEventListener("mouseleave", () => {
                pointerState.active = false;
                animate(aura, { opacity: 0 }, { duration: 0.4 });
            });
        }

        const scrollState = { progress: 0, velocity: 0 };
        scroll((progress, info) => {
            scrollState.progress = progress;
            scrollState.velocity = info && info.y ? info.y.velocity : 0;
        });

        initCanvasEngine(mode, M, pointerState, scrollState);
    }

    function attachPointerTiltAndSpotlight(el, M, options = {}) {
        const { maxTilt = 5, scale = 1.015, liftY = -5, enableTilt = true } = options;
        const { animate, hover, motionValue, springValue } = M;
        const finePointer = window.matchMedia("(pointer: fine)").matches;

        if (!finePointer) return;

        if (!enableTilt) {
            hover(el, () => {
                const onMove = (e) => {
                    const rect = el.getBoundingClientRect();
                    if (!rect.width || !rect.height) return;
                    const px = (e.clientX - rect.left) / rect.width;
                    const py = (e.clientY - rect.top) / rect.height;
                    el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
                    el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
                };
                el.addEventListener("pointermove", onMove, { passive: true });
                return () => {
                    el.removeEventListener("pointermove", onMove);
                };
            });
            return;
        }

        const springCfg = { stiffness: 260, damping: 24, mass: 0.6 };
        const rx = motionValue(0);
        const ry = motionValue(0);
        const ty = motionValue(0);
        const sc = motionValue(1);
        const srx = springValue(rx, springCfg);
        const sry = springValue(ry, springCfg);
        const sty = springValue(ty, springCfg);
        const ssc = springValue(sc, springCfg);
        let isHovered = false;
        let rafPending = false;

        const renderTilt = () => {
            rafPending = false;
            const xVal = srx.get();
            const yVal = sry.get();
            const tVal = sty.get();
            const sVal = ssc.get();

            if (
                !isHovered &&
                Math.abs(xVal) < 0.02 &&
                Math.abs(yVal) < 0.02 &&
                Math.abs(tVal) < 0.05 &&
                Math.abs(sVal - 1) < 0.001
            ) {
                el.style.transform = "";
                return;
            }

            el.style.transform = `perspective(900px) rotateX(${xVal.toFixed(2)}deg) rotateY(${yVal.toFixed(2)}deg) translate3d(0, ${tVal.toFixed(2)}px, 0) scale(${sVal.toFixed(4)})`;
        };

        const scheduleRender = () => {
            if (!rafPending) {
                rafPending = true;
                requestAnimationFrame(renderTilt);
            }
        };

        srx.on("change", scheduleRender);
        sry.on("change", scheduleRender);
        sty.on("change", scheduleRender);
        ssc.on("change", scheduleRender);

        hover(el, () => {
            isHovered = true;
            ty.set(liftY);
            sc.set(scale);

            const onMove = (e) => {
                const rect = el.getBoundingClientRect();
                if (!rect.width || !rect.height) return;
                const px = (e.clientX - rect.left) / rect.width;
                const py = (e.clientY - rect.top) / rect.height;
                el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
                el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
                rx.set((0.5 - py) * maxTilt * 2);
                ry.set((px - 0.5) * maxTilt * 2);
            };
            el.addEventListener("pointermove", onMove, { passive: true });
            return () => {
                isHovered = false;
                el.removeEventListener("pointermove", onMove);
                rx.set(0);
                ry.set(0);
                ty.set(0);
                sc.set(1);
            };
        });
    }

    function attachInteractiveButton(el, M, config = {}) {
        const { hoverScale = 1.04, hoverY = -2, pressScale = 0.96, onHoverStart, onHoverEnd } = config;
        const { animate, hover, press } = M;

        hover(el, () => {
            animate(el, { y: hoverY, scale: hoverScale }, { type: "spring", stiffness: 420, damping: 22 });
            if (onHoverStart) onHoverStart(el);
            return () => {
                animate(el, { y: 0, scale: 1 }, { type: "spring", stiffness: 360, damping: 24 });
                if (onHoverEnd) onHoverEnd(el);
            };
        });

        press(el, () => {
            animate(el, { scale: pressScale, y: 0 }, { type: "spring", stiffness: 550, damping: 28 });
            return () => {
                animate(el, { scale: 1 }, { type: "spring", stiffness: 400, damping: 22 });
            };
        });
    }

    function setupModeToggleNotification(mode, M) {
        const { animate } = M;
        const notifyBtns = Array.from(document.querySelectorAll(".mode-toggle .toggle-btn.toggle-notify"));
        if (!notifyBtns.length) return;

        const isSoftware = mode === "software";
        const glowFrom = isSoftware ? "0 0 0px rgba(170, 204, 0, 0)" : "0 0 0px rgba(245, 203, 92, 0)";
        const glowPeak = isSoftware ? "0 0 18px rgba(170, 204, 0, 0.52)" : "0 0 18px rgba(245, 203, 92, 0.58)";
        const borderFrom = isSoftware ? "rgba(170, 204, 0, 0.25)" : "rgba(245, 203, 92, 0.3)";
        const borderPeak = isSoftware ? "rgba(170, 204, 0, 0.85)" : "rgba(245, 203, 92, 0.9)";

        notifyBtns.forEach((btn) => {
            animate(
                btn,
                {
                    boxShadow: [glowFrom, glowPeak, glowFrom],
                    borderColor: [borderFrom, borderPeak, borderFrom]
                },
                { duration: 2.3, repeat: Infinity, ease: "easeInOut" }
            );

            const dot = btn.querySelector(".toggle-notify-dot");
            if (dot) {
                animate(
                    dot,
                    { scale: [1, 1.28, 1], opacity: [0.8, 1, 0.8] },
                    { duration: 1.7, repeat: Infinity, ease: "easeInOut" }
                );
            }

            const ring = btn.querySelector(".toggle-notify-ring");
            if (ring) {
                animate(
                    ring,
                    { scale: [1, 2.6], opacity: [0.9, 0] },
                    { duration: 1.45, repeat: Infinity, repeatDelay: 0.9, ease: "easeOut" }
                );
            }

            const shimmer = btn.querySelector(".toggle-shimmer");
            if (shimmer) {
                animate(
                    shimmer,
                    { x: ["-140%", "280%"], opacity: [0, 0.78, 0] },
                    { duration: 1.15, repeat: Infinity, repeatDelay: 2.6, ease: [0.22, 1, 0.36, 1] }
                );
            }
        });

        return () => {
            notifyBtns.forEach((btn) => {
                if (btn.matches(":hover")) return;
                animate(
                    btn,
                    { scale: [1, 1.07, 1] },
                    { duration: 0.7, delay: 0.35, ease: [0.16, 1, 0.3, 1] }
                );
            });
        };
    }

    function setupNavigation(M) {
        const { animate, hover, press, scroll, stagger } = M;
        const nav = document.querySelector("nav");
        const logo = document.querySelector("nav .logo");
        const logoDot = document.querySelector("nav .logo span");
        const navLinksContainer = document.querySelector(".nav-links");
        const navLinks = Array.from(document.querySelectorAll(".nav-links a"));
        const toggleBtns = Array.from(document.querySelectorAll(".mode-toggle .toggle-btn"));
        const mobileMenu = document.getElementById("mobile-menu");

        if (nav) {
            animate(nav, { y: [-20, 0], opacity: [0, 1] }, { duration: 0.65, ease: [0.22, 1, 0.36, 1] });
            scroll((progress, info) => {
                const y = info && info.y ? info.y.current : window.scrollY;
                nav.style.boxShadow = y > 24 ? "0 12px 32px rgba(0, 0, 0, 0.35)" : "none";
            });
        }

        if (logo) {
            hover(logo, () => {
                animate(logo, { scale: 1.07 }, { type: "spring", stiffness: 420, damping: 20 });
                if (logoDot) animate(logoDot, { scale: 1.35, y: -3 }, { type: "spring", stiffness: 500, damping: 16 });
                return () => {
                    animate(logo, { scale: 1 }, { type: "spring", stiffness: 350, damping: 22 });
                    if (logoDot) animate(logoDot, { scale: 1, y: 0 }, { type: "spring", stiffness: 350, damping: 22 });
                };
            });
            press(logo, () => {
                animate(logo, { scale: 0.95 }, { type: "spring", stiffness: 550, damping: 28 });
                return () => animate(logo, { scale: 1 }, { type: "spring", stiffness: 400, damping: 22 });
            });
        }

        navLinks.forEach((link) => {
            attachInteractiveButton(link, M, { hoverScale: 1.03, hoverY: -2, pressScale: 0.95 });
        });

        toggleBtns.forEach((btn) => {
            attachInteractiveButton(btn, M, { hoverScale: 1.05, hoverY: -1, pressScale: 0.94 });
        });

        // Active section scroll-spy for hash links on current page
        const sectionTargets = navLinks
            .map((link) => {
                const href = link.getAttribute("href") || "";
                if (!href.startsWith("#")) return null;
                const target = document.querySelector(href);
                return target ? { link, target } : null;
            })
            .filter(Boolean);

        if (sectionTargets.length > 0 && "IntersectionObserver" in window) {
            const spy = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (!entry.isIntersecting) return;
                        sectionTargets.forEach(({ link, target }) => {
                            link.classList.toggle("nav-active", target === entry.target);
                        });
                    });
                },
                { rootMargin: "-35% 0px -55% 0px", threshold: 0.01 }
            );
            sectionTargets.forEach(({ target }) => spy.observe(target));
        }

        // Mobile drawer + hamburger bar Motion choreography
        if (mobileMenu && navLinksContainer) {
            const bars = mobileMenu.querySelectorAll(".bar");
            let isOpen = false;

            const setMenuState = (open) => {
                isOpen = open;
                navLinksContainer.classList.toggle("active", open);
                mobileMenu.classList.toggle("active", open);
                mobileMenu.setAttribute("aria-expanded", String(open));

                if (bars.length === 3) {
                    if (open) {
                        animate(bars[0], { y: 8, rotate: -45, width: "14px" }, { type: "spring", stiffness: 380, damping: 24 });
                        animate(bars[1], { scaleX: 0.85 }, { duration: 0.2 });
                        animate(bars[2], { y: -8, rotate: 45, width: "14px" }, { type: "spring", stiffness: 380, damping: 24 });
                    } else {
                        animate(bars[0], { y: 0, rotate: 0, width: "25px" }, { type: "spring", stiffness: 380, damping: 24 });
                        animate(bars[1], { scaleX: 1 }, { duration: 0.2 });
                        animate(bars[2], { y: 0, rotate: 0, width: "25px" }, { type: "spring", stiffness: 380, damping: 24 });
                    }
                }

                if (window.innerWidth <= 768) {
                    if (open) {
                        animate(navLinksContainer, { opacity: [0, 1], y: [-10, 0] }, { duration: 0.28, ease: "easeOut" });
                        animate(
                            navLinks,
                            { opacity: [0, 1], y: [18, 0] },
                            { duration: 0.42, delay: stagger(0.06, { startDelay: 0.05 }), ease: [0.16, 1, 0.3, 1] }
                        );
                    } else {
                        animate(navLinksContainer, { opacity: 0, y: -8 }, { duration: 0.2, ease: "easeIn" });
                        animate(navLinks, { opacity: 0, y: 12 }, { duration: 0.16 });
                    }
                }
            };

            mobileMenu.setAttribute("role", "button");
            mobileMenu.setAttribute("tabindex", "0");
            mobileMenu.setAttribute("aria-label", "Toggle navigation menu");
            mobileMenu.setAttribute("aria-expanded", "false");

            mobileMenu.addEventListener("click", () => setMenuState(!isOpen));
            mobileMenu.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setMenuState(!isOpen);
                }
            });

            navLinks.forEach((link) => {
                link.addEventListener("click", () => {
                    if (window.innerWidth <= 768 && isOpen) setMenuState(false);
                });
            });

            // Reset inline drawer styles when crossing back to desktop width
            const mq = window.matchMedia("(min-width: 769px)");
            const resetOnDesktop = (e) => {
                if (e.matches) {
                    isOpen = false;
                    navLinksContainer.classList.remove("active");
                    mobileMenu.classList.remove("active");
                    navLinksContainer.style.opacity = "";
                    navLinksContainer.style.transform = "";
                    navLinks.forEach((a) => {
                        a.style.opacity = "";
                        a.style.transform = "";
                    });
                }
            };
            if (mq.addEventListener) mq.addEventListener("change", resetOnDesktop);
        }
    }

    function runSplashSequence(mode, M, onReady) {
        const splash = document.getElementById("splash-screen");
        const body = document.body;

        if (!splash) {
            body.classList.remove("no-scroll");
            onReady();
            return;
        }

        const topBar = splash.querySelector(".top-bar");
        const bottomBar = splash.querySelector(".bottom-bar");
        const textContainer = splash.querySelector(".slit-text-container");
        const slitText = splash.querySelector(".slit-text");
        const { animate } = M;

        let finished = false;
        let heroLaunched = false;
        const triggerHeroOnce = () => {
            if (heroLaunched) return;
            heroLaunched = true;
            onReady();
        };

        const finishSplash = () => {
            if (finished) return;
            finished = true;
            body.classList.remove("no-scroll");
            triggerHeroOnce();
            setTimeout(() => splash.remove(), 120);
        };

        // Allow user to click/press key to skip splash immediately
        const skipSplash = () => {
            if (finished) return;
            triggerHeroOnce();
            const exitAnims = [];
            if (topBar) exitAnims.push(animate(topBar, { y: "-100%" }, { duration: 0.45, ease: [0.76, 0, 0.24, 1] }));
            if (bottomBar) exitAnims.push(animate(bottomBar, { y: "100%" }, { duration: 0.45, ease: [0.76, 0, 0.24, 1] }));
            if (textContainer) exitAnims.push(animate(textContainer, { opacity: 0 }, { duration: 0.35 }));
            Promise.all(exitAnims.map((a) => a.finished)).then(finishSplash).catch(finishSplash);
        };

        splash.style.pointerEvents = "auto";
        splash.addEventListener("click", skipSplash, { once: true });
        window.addEventListener("keydown", (e) => {
            if (e.key === "Escape" || e.key === "Enter" || e.key === " ") skipSplash();
        }, { once: true });

        const holdTime = mode === "software" ? 1.05 : 1.35;
        const sequence = [
            [topBar, { y: ["0%", "-24%"] }, { duration: 0.75, delay: 0.2, ease: [0.76, 0, 0.24, 1] }],
            [bottomBar, { y: ["0%", "24%"] }, { duration: 0.75, at: "<", ease: [0.76, 0, 0.24, 1] }],
            [slitText, { opacity: [0, 1], scale: [0.94, 1], filter: ["blur(8px)", "blur(0px)"] }, { duration: 0.75, at: "-0.45", ease: [0.16, 1, 0.3, 1] }],
            [topBar, { y: "-100%" }, { duration: 0.85, at: `+${holdTime - 0.45}`, ease: [0.8, 0, 0.2, 1] }],
            [bottomBar, { y: "100%" }, { duration: 0.85, at: "<", ease: [0.8, 0, 0.2, 1] }],
            [slitText, { scale: 1.05, opacity: 0 }, { duration: 0.45, at: "<", ease: "easeIn" }],
            [textContainer, { opacity: 0 }, { duration: 0.6, at: "-0.25", ease: "easeOut" }]
        ].filter((seg) => seg[0]);

        // Start hero reveal just as the shutter curtains begin parting for a seamless transition
        const heroRevealDelayMs = Math.round((0.2 + 0.75 - 0.45 + 0.75 + holdTime - 0.35) * 1000);
        setTimeout(() => {
            if (!finished) triggerHeroOnce();
        }, heroRevealDelayMs);

        const controls = animate(sequence);
        controls.finished.then(() => {
            if (!finished) {
                splash.style.pointerEvents = "none";
                finishSplash();
            }
        }).catch(finishSplash);
    }

    function initPortfolioHero(M) {
        const { animate, stagger, hover, press, scroll } = M;
        const hero = document.querySelector(".hero");
        const heroContent = document.querySelector(".hero-content");
        const heroImageWrap = document.querySelector(".hero-image-wrapper");
        const heroImage = document.querySelector(".hero-image");
        const scrollArrows = document.querySelector(".scroll-arrows");

        if (heroContent) {
            heroContent.style.opacity = "1";
            const items = heroContent.querySelectorAll(".greeting, h1, p, .scroll-arrows");
            animate(
                items,
                { opacity: [0, 1], y: [28, 0], filter: ["blur(6px)", "blur(0px)"] },
                { duration: 0.8, delay: stagger(0.1), ease: [0.16, 1, 0.3, 1] }
            );
        }

        if (heroImageWrap) {
            const imgEntrance = animate(
                heroImageWrap,
                { opacity: [0, 1], y: [36, 0], scale: [0.94, 1] },
                { duration: 0.95, delay: 0.22, ease: [0.16, 1, 0.3, 1] }
            );
            if (heroImage) {
                attachPointerTiltAndSpotlight(heroImage, M, { maxTilt: 7, scale: 1.03, liftY: -8, enableTilt: true });
            }
            if (hero) {
                imgEntrance.finished.then(() => {
                    scroll(
                        animate(heroImageWrap, { y: [0, -55] }, { ease: "linear" }),
                        { target: hero, offset: ["start start", "end start"] }
                    );
                });
            }
        }

        if (scrollArrows) {
            const topArrow = scrollArrows.querySelector(".arrow-top");
            const bottomArrow = scrollArrows.querySelector(".arrow-bottom");
            if (topArrow) {
                animate(topArrow, { y: [-4, 4, -4], opacity: [0.25, 1, 0.25] }, { duration: 1.6, repeat: Infinity, ease: "easeInOut" });
            }
            if (bottomArrow) {
                animate(bottomArrow, { y: [-4, 4, -4], opacity: [0.25, 1, 0.25] }, { duration: 1.6, delay: 0.25, repeat: Infinity, ease: "easeInOut" });
            }
            attachInteractiveButton(scrollArrows, M, { hoverScale: 1.15, hoverY: 2, pressScale: 0.92 });
        }

        if (hero && heroContent) {
            scroll(
                animate(heroContent, { y: [0, -35] }, { ease: "linear" }),
                { target: hero, offset: ["start start", "end start"] }
            );
        }
    }

    function initSoftwareHero(M) {
        const { animate, stagger, scroll } = M;
        const hero = document.querySelector(".software-hero");
        const heroContent = document.querySelector(".software-hero-content");
        const pixelArrows = document.querySelector(".pixel-arrows");

        if (hero) {
            hero.classList.add("active");
            hero.style.opacity = "1";
            hero.style.transform = "none";
        }

        if (heroContent) {
            const parts = heroContent.querySelectorAll(".descriptor, h1, p, .cta-group > *, .pixel-arrows");
            animate(
                parts,
                { opacity: [0, 1], y: [26, 0], filter: ["blur(4px)", "blur(0px)"] },
                { duration: 0.72, delay: stagger(0.09), ease: [0.16, 1, 0.3, 1] }
            );

            const descriptor = heroContent.querySelector(".descriptor");
            if (descriptor) {
                M.hover(descriptor, () => {
                    animate(descriptor, { y: -2, scale: 1.03 }, { type: "spring", stiffness: 420, damping: 22 });
                    return () => animate(descriptor, { y: 0, scale: 1 }, { type: "spring", stiffness: 360, damping: 24 });
                });
            }
        }

        if (pixelArrows) {
            animate(
                pixelArrows,
                { y: [0, 10, 0], opacity: [0.75, 1, 0.75] },
                { duration: 1.8, repeat: Infinity, ease: "easeInOut" }
            );
            attachInteractiveButton(pixelArrows, M, { hoverScale: 1.15, hoverY: 4, pressScale: 0.92 });
        }

        if (hero && heroContent) {
            scroll(
                animate(heroContent, { y: [0, -45] }, { ease: "linear" }),
                { target: hero, offset: ["start start", "end start"] }
            );
        }
    }

    function initPortfolioSections(M) {
        const { animate, inView, stagger } = M;

        // Section container reveals + inner child choreography
        document.querySelectorAll("main > section.reveal").forEach((section) => {
            const cards = section.querySelectorAll(".glass-card, .contact-item");
            cards.forEach((card) => {
                card.style.opacity = "0";
            });

            inView(
                section,
                () => {
                    section.classList.add("active");
                    animate(section, { opacity: [0, 1], y: [32, 0] }, { duration: 0.7, ease: [0.16, 1, 0.3, 1] });

                    if (cards.length > 0) {
                        animate(
                            cards,
                            { opacity: [0, 1], y: [24, 0], scale: [0.97, 1] },
                            { duration: 0.65, delay: stagger(0.08, { startDelay: 0.08 }), ease: [0.16, 1, 0.3, 1] }
                        );
                    }

                    const expItems = section.querySelectorAll(".exp-item");
                    if (expItems.length > 0) {
                        animate(
                            expItems,
                            { opacity: [0, 1], x: [-16, 0] },
                            { duration: 0.55, delay: stagger(0.12, { startDelay: 0.16 }), ease: "easeOut" }
                        );
                    }
                },
                { amount: 0.08 }
            );
        });

        // Interactive tilt + spotlight on all glass cards (experience, filmography, repositories, build CTA)
        document.querySelectorAll(".glass-card").forEach((card) => {
            const isLargeCard = card.closest("#experience") || card.closest("#build-something");
            attachPointerTiltAndSpotlight(card, M, {
                maxTilt: isLargeCard ? 2.5 : 5,
                scale: isLargeCard ? 1.008 : 1.02,
                enableTilt: true
            });
        });

        // Interactive spring buttons & external arrows
        document.querySelectorAll(".project-link").forEach((link) => {
            const svg = link.querySelector("svg");
            attachInteractiveButton(link, M, {
                hoverScale: 1.04,
                hoverY: -2,
                pressScale: 0.96,
                onHoverStart: () => {
                    if (svg) animate(svg, { x: 4, y: -1 }, { type: "spring", stiffness: 450, damping: 20 });
                },
                onHoverEnd: () => {
                    if (svg) animate(svg, { x: 0, y: 0 }, { type: "spring", stiffness: 350, damping: 22 });
                }
            });
        });

        // Interactive tags (if present)
        document.querySelectorAll(".tag").forEach((tag) => {
            attachInteractiveButton(tag, M, { hoverScale: 1.06, hoverY: -2, pressScale: 0.95 });
        });

        // Digital Hubs contact cards
        document.querySelectorAll(".contact-item").forEach((item) => {
            const icon = item.querySelector(".contact-icon");
            attachPointerTiltAndSpotlight(item, M, { maxTilt: 3, scale: 1.02, enableTilt: false });
            attachInteractiveButton(item, M, {
                hoverScale: 1.02,
                hoverY: -4,
                pressScale: 0.97,
                onHoverStart: () => {
                    if (icon) animate(icon, { scale: 1.14, rotate: 6 }, { type: "spring", stiffness: 420, damping: 18 });
                },
                onHoverEnd: () => {
                    if (icon) animate(icon, { scale: 1, rotate: 0 }, { type: "spring", stiffness: 320, damping: 22 });
                }
            });
        });
    }

    function initSoftwareSections(M) {
        const { animate, inView, stagger, hover, scroll } = M;

        // Standard reveal sections (excluding .software-hero which runs on splash finish)
        document.querySelectorAll("main > section.reveal:not(.software-hero)").forEach((section) => {
            const capabilityCards = section.querySelectorAll(".capability-card");
            const processSteps = section.querySelectorAll(".process-step");
            const philosophyItems = section.querySelectorAll(".philosophy-item");
            const formGroups = section.querySelectorAll(".enquiry-form .form-group, .enquiry-form button[type='submit']");

            [...capabilityCards, ...processSteps, ...philosophyItems, ...formGroups].forEach((el) => {
                el.style.opacity = "0";
            });

            inView(
                section,
                () => {
                    section.classList.add("active");
                    animate(section, { opacity: [0, 1], y: [30, 0] }, { duration: 0.65, ease: [0.16, 1, 0.3, 1] });

                    if (capabilityCards.length > 0) {
                        animate(
                            capabilityCards,
                            { opacity: [0, 1], y: [26, 0], scale: [0.97, 1] },
                            { duration: 0.6, delay: stagger(0.08, { startDelay: 0.08 }), ease: [0.16, 1, 0.3, 1] }
                        );
                    }

                    if (processSteps.length > 0) {
                        animate(
                            processSteps,
                            { opacity: [0, 1], x: [-24, 0] },
                            { duration: 0.55, delay: stagger(0.09, { startDelay: 0.1 }), ease: [0.16, 1, 0.3, 1] }
                        );
                    }

                    if (philosophyItems.length > 0) {
                        animate(
                            philosophyItems,
                            { opacity: [0, 1], x: [-20, 0] },
                            { duration: 0.55, delay: stagger(0.08, { startDelay: 0.08 }), ease: "easeOut" }
                        );
                    }

                    if (formGroups.length > 0) {
                        animate(
                            formGroups,
                            { opacity: [0, 1], y: [16, 0] },
                            { duration: 0.5, delay: stagger(0.055, { startDelay: 0.12 }), ease: "easeOut" }
                        );
                    }
                },
                { amount: 0.06 }
            );
        });

        // Pipeline progress track driven by scroll
        const processContainer = document.querySelector(".process-container");
        if (processContainer) {
            const track = document.createElement("div");
            track.className = "process-track";
            track.setAttribute("aria-hidden", "true");
            track.innerHTML = '<div class="process-track-fill"></div>';
            processContainer.prepend(track);
            const fill = track.querySelector(".process-track-fill");
            if (fill) {
                scroll(animate(fill, { scaleY: [0, 1] }, { ease: "linear" }), {
                    target: processContainer,
                    offset: ["start 78%", "end 55%"]
                });
            }
        }

        // Work items split reveal & parallax
        document.querySelectorAll(".work-item").forEach((item, index) => {
            const isEven = index % 2 === 1;
            const media = item.querySelector(".work-image");
            const info = item.querySelector(".work-info");
            const blocks = item.querySelectorAll(".detail-block");

            inView(
                item,
                () => {
                    item.classList.add("active");
                    animate(item, { opacity: [0, 1], y: [24, 0] }, { duration: 0.65, ease: [0.16, 1, 0.3, 1] });
                    if (media) {
                        animate(
                            media,
                            { opacity: [0, 1], x: [isEven ? 32 : -32, 0], scale: [0.96, 1] },
                            { duration: 0.7, ease: [0.16, 1, 0.3, 1] }
                        );
                    }
                    if (info) {
                        animate(
                            info,
                            { opacity: [0, 1], x: [isEven ? -24 : 24, 0] },
                            { duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }
                        );
                    }
                    if (blocks.length > 0) {
                        animate(
                            blocks,
                            { opacity: [0, 1], y: [12, 0] },
                            { duration: 0.45, delay: stagger(0.07, { startDelay: 0.2 }), ease: "easeOut" }
                        );
                    }
                },
                { amount: 0.1 }
            );

            if (media) {
                attachPointerTiltAndSpotlight(media, M, { maxTilt: 4.5, scale: 1.015, liftY: -4, enableTilt: true });
                const innerTerminal = media.firstElementChild;
                if (innerTerminal) {
                    scroll(
                        animate(innerTerminal, { y: [14, -14] }, { ease: "linear" }),
                        { target: item, offset: ["start end", "end start"] }
                    );
                }
            }
        });

        // Capability cards tilt + spotlight + badge pop
        document.querySelectorAll(".capability-card").forEach((card) => {
            const num = card.querySelector(".capability-num");
            attachPointerTiltAndSpotlight(card, M, { maxTilt: 4.5, scale: 1.018, enableTilt: true });
            if (num) {
                hover(card, () => {
                    animate(num, { x: 4, scale: 1.08 }, { type: "spring", stiffness: 400, damping: 20 });
                    return () => animate(num, { x: 0, scale: 1 }, { type: "spring", stiffness: 320, damping: 22 });
                });
            }
        });

        // Process steps hover nudge + spotlight
        document.querySelectorAll(".process-step").forEach((step) => {
            const num = step.querySelector(".process-num");
            attachPointerTiltAndSpotlight(step, M, { maxTilt: 2, scale: 1.01, enableTilt: false });
            hover(step, () => {
                animate(step, { x: 8 }, { type: "spring", stiffness: 380, damping: 24 });
                if (num) animate(num, { scale: 1.18 }, { type: "spring", stiffness: 420, damping: 18 });
                return () => {
                    animate(step, { x: 0 }, { type: "spring", stiffness: 340, damping: 24 });
                    if (num) animate(num, { scale: 1 }, { type: "spring", stiffness: 340, damping: 22 });
                };
            });
        });

        // Philosophy items hover highlight
        document.querySelectorAll(".philosophy-item").forEach((item) => {
            const heading = item.querySelector("h3");
            hover(item, () => {
                animate(item, { x: 10 }, { type: "spring", stiffness: 360, damping: 24 });
                if (heading) animate(heading, { color: "#aacc00" }, { duration: 0.25 });
                return () => {
                    animate(item, { x: 0 }, { type: "spring", stiffness: 320, damping: 24 });
                    if (heading) animate(heading, { color: "#e6f0e6" }, { duration: 0.25 });
                };
            });
        });

        // Person behind the code spotlight
        const personCard = document.querySelector(".person-card");
        if (personCard) {
            attachPointerTiltAndSpotlight(personCard, M, { maxTilt: 2.5, scale: 1.01, enableTilt: true });
        }

        // All primary & secondary CTAs
        document.querySelectorAll(".primary-cta").forEach((btn) => {
            attachInteractiveButton(btn, M, { hoverScale: 1.035, hoverY: -2, pressScale: 0.96 });
        });
        document.querySelectorAll(".secondary-cta").forEach((link) => {
            attachInteractiveButton(link, M, { hoverScale: 1.04, hoverY: -2, pressScale: 0.96 });
        });

        // Enquiry form spotlight & interactive focus animations for all form options
        const enquiryForm = document.querySelector(".enquiry-form");
        if (enquiryForm) {
            attachPointerTiltAndSpotlight(enquiryForm, M, { maxTilt: 1.5, scale: 1.004, enableTilt: false });

            enquiryForm.querySelectorAll(".form-group").forEach((group) => {
                const control = group.querySelector(".form-control");
                const label = group.querySelector("label");
                if (!control) return;

                control.addEventListener("focus", () => {
                    group.classList.add("is-focused");
                    animate(control, { scale: 1.01 }, { type: "spring", stiffness: 400, damping: 26 });
                    if (label) animate(label, { x: 4, color: "#aacc00" }, { duration: 0.2 });
                });

                control.addEventListener("blur", () => {
                    group.classList.remove("is-focused");
                    animate(control, { scale: 1 }, { type: "spring", stiffness: 350, damping: 24 });
                    if (label) animate(label, { x: 0, color: "#55a630" }, { duration: 0.2 });
                });

                if (control.tagName === "SELECT") {
                    control.addEventListener("change", () => {
                        animate(control, { scale: [1.02, 1] }, { type: "spring", stiffness: 450, damping: 20 });
                    });
                }
            });
        }
    }

    function initFooterReveal(M) {
        const footer = document.querySelector("footer");
        if (!footer) return;
        const { animate, inView } = M;
        footer.style.opacity = "0";
        inView(
            footer,
            () => {
                animate(footer, { opacity: [0, 1], y: [20, 0] }, { duration: 0.6, ease: "easeOut" });
            },
            { amount: 0.1 }
        );
    }

    window.initPortfolioMotion = function initPortfolioMotion(options = {}) {
        const mode = options.mode === "software" ? "software" : "portfolio";
        ensureBackgroundLayers();

        const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const M = window.Motion;

        if (prefersReduced || !M || typeof M.animate !== "function") {
            createReducedMotionFallback(mode);
            return;
        }

        initBackgroundMotion(mode, M);
        setupNavigation(M);
        const pulseToggleAttention = setupModeToggleNotification(mode, M);

        if (mode === "software") {
            initSoftwareSections(M);
        } else {
            initPortfolioSections(M);
        }
        initFooterReveal(M);

        const launchHero = () => {
            if (mode === "software") {
                initSoftwareHero(M);
            } else {
                initPortfolioHero(M);
            }
            if (pulseToggleAttention) pulseToggleAttention();
        };

        runSplashSequence(mode, M, launchHero);
    };
})();
