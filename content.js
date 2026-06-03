/*
 * Claude Hebrew BiDi Fix — JS layer (v0.2.0)
 * ------------------------------------------
 * The CSS layer (content.css) fixes paragraph-level direction.
 * This JS layer fixes SEGMENT-level issues: Latin tokens embedded in
 * Hebrew paragraphs (e.g. "v0.1", "Chrome Web Store ($5)") get reordered
 * by the BiDi algorithm. We wrap each Latin segment in <bdi dir="ltr">.
 *
 * STABILITY MODEL (why earlier versions froze the page):
 *  Earlier builds used an aggressive MutationObserver that re-ran on every
 *  tiny DOM change during streaming, creating a feedback loop that locked
 *  the main thread and crashed claude.ai.
 *
 *  This version uses NO MutationObserver. Instead:
 *   - A gentle polling sweep runs every SWEEP_INTERVAL ms.
 *   - It only runs when the tab is visible AND the user has been idle
 *     (no scroll/typing) for a moment — so it never fights streaming.
 *   - Each sweep is TIME-BUDGETED: it processes at most MAX_MS worth of
 *     work, then yields and continues next tick. It can never block.
 *   - Processed text nodes are tracked in a WeakSet, so repeat sweeps are
 *     cheap and never touch the same node twice.
 *
 * Scope is limited to claude.ai by the manifest `matches`.
 */

(function () {
    'use strict';

    // ---- Tunables ----
    const SWEEP_INTERVAL = 2000; // ms between sweeps
    const IDLE_BEFORE = 600;     // ms of no scroll/typing before a sweep runs
    const MAX_MS = 8;            // max ms of processing per sweep (then yield)

    // A "Latin segment": a Latin letter plus trailing Latin/digit/punctuation
    // that binds to it. Requires >=1 Latin letter so bare numbers are left be.
    const LATIN_SEGMENT = /[A-Za-z][A-Za-z0-9._\-/:()+\$%=]*/g;
    const HAS_HEBREW = /[\u0590-\u05FF]/;
    const HAS_LATIN = /[A-Za-z]/;

    const SKIP_TAGS = new Set([
        'PRE', 'CODE', 'SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT',
        'BDI', 'NOSCRIPT', 'SVG', 'CANVAS', 'MATH'
    ]);

    const processed = new WeakSet();
    const fixedBlocks = new WeakSet();

    // Block-level tags whose direction we set to RTL when they contain Hebrew.
    const BLOCK_TAGS = new Set([
        'P', 'LI', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
        'TD', 'TH', 'DIV'
    ]);

    // Walk up to the nearest block container and, if it contains Hebrew,
    // force it to RTL via inline style. Inline style beats the stylesheet's
    // `unicode-bidi: plaintext`, so a Hebrew paragraph that happens to START
    // with a Latin word still lays out right-to-left.
    function fixBlockDirection(node) {
        let el = node.parentElement;
        while (el && !BLOCK_TAGS.has(el.tagName)) {
            el = el.parentElement;
        }
        if (!el || fixedBlocks.has(el)) return;
        if (shouldSkip(el)) return;
        if (HAS_HEBREW.test(el.textContent || '')) {
            el.style.direction = 'rtl';
            el.style.unicodeBidi = 'isolate';
            el.style.textAlign = 'start';
            fixedBlocks.add(el);
        }
    }

    let lastActivity = 0;
    let running = false;
    // A reusable list of nodes still to process (carried across sweeps so a
    // single huge page is handled in time-budgeted chunks).
    let workQueue = [];

    function markActivity() { lastActivity = Date.now(); }

    function shouldSkip(el) {
        let p = el;
        while (p) {
            if (p.nodeType === Node.ELEMENT_NODE) {
                if (SKIP_TAGS.has(p.tagName)) return true;
                if (p.isContentEditable) return true;
            }
            p = p.parentElement;
        }
        return false;
    }

    function processTextNode(node) {
        if (processed.has(node)) return;
        if (!node.isConnected) return;
        const parent = node.parentElement;
        if (!parent || shouldSkip(parent)) return;

        const text = node.nodeValue;
        if (!text || text.length < 2) return;
        if (!HAS_HEBREW.test(text)) return;  // pure Latin / neutral: leave

        // Force the containing block to RTL (handles paragraphs that start
        // with a Latin word but are Hebrew overall).
        fixBlockDirection(node);

        if (!HAS_LATIN.test(text)) return;   // pure Hebrew: no segments to wrap

        const frag = document.createDocumentFragment();
        let lastIndex = 0;
        let match;
        let madeChange = false;
        LATIN_SEGMENT.lastIndex = 0;

        while ((match = LATIN_SEGMENT.exec(text)) !== null) {
            if (match.index > lastIndex) {
                frag.appendChild(
                    document.createTextNode(text.slice(lastIndex, match.index))
                );
            }
            const bdi = document.createElement('bdi');
            bdi.setAttribute('dir', 'ltr');
            bdi.textContent = match[0];
            frag.appendChild(bdi);
            lastIndex = match.index + match[0].length;
            madeChange = true;
        }
        if (lastIndex < text.length) {
            frag.appendChild(document.createTextNode(text.slice(lastIndex)));
        }

        if (!madeChange) {
            processed.add(node);
            return;
        }
        frag.childNodes.forEach(n => {
            if (n.nodeType === Node.TEXT_NODE) processed.add(n);
        });
        parent.replaceChild(frag, node);
    }

    // Collect candidate text nodes into workQueue (only when queue is empty).
    function refillQueue() {
        const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
            {
                acceptNode(n) {
                    if (processed.has(n)) return NodeFilter.FILTER_REJECT;
                    if (shouldSkip(n.parentElement)) return NodeFilter.FILTER_REJECT;
                    return NodeFilter.FILTER_ACCEPT;
                }
            }
        );
        const out = [];
        let n;
        while ((n = walker.nextNode())) out.push(n);
        workQueue = out;
    }

    // One time-budgeted pass. Returns true if work remains.
    function drainQueue() {
        const start = performance.now();
        while (workQueue.length) {
            const node = workQueue.shift();
            processTextNode(node);
            if (performance.now() - start > MAX_MS) {
                return workQueue.length > 0; // yield; more remains
            }
        }
        return false;
    }

    function sweep() {
        if (running) return;
        if (document.hidden) return;                       // tab not visible
        if (Date.now() - lastActivity < IDLE_BEFORE) return; // user just acted

        running = true;
        try {
            if (workQueue.length === 0) refillQueue();
            drainQueue(); // processes a time-limited chunk
        } catch (e) {
            // Never let an error kill the loop or the page.
            // (Intentionally swallow; next sweep retries.)
        } finally {
            running = false;
        }
    }

    function init() {
        // Track user activity so we never sweep mid-interaction.
        ['scroll', 'keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(ev => {
            window.addEventListener(ev, markActivity, { passive: true, capture: true });
        });

        // The gentle heartbeat. setInterval is fine: each tick is cheap and
        // time-budgeted, and bails early if the tab is hidden or busy.
        setInterval(sweep, SWEEP_INTERVAL);

        // One initial sweep shortly after load (page already has content).
        setTimeout(() => { lastActivity = 0; sweep(); }, 1200);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
