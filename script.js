/* =========================================================
   ORCA — Hunter x  ·  interactions
   ========================================================= */
(function () {
  'use strict';

  /* =========================================================
     EMAILJS  ·  automatic pre-order confirmation emails
     ---------------------------------------------------------
     1. Create a free account at https://www.emailjs.com
     2. Add an Email Service  -> copy its SERVICE ID
     3. Create an Email Template with these variables in the body:
          {{first_name}} {{last_name}} {{email}} {{ticket}} {{reason}}
        and set the template "To email" field to:  {{email}}
        (add your own address in the template Cc/Bcc to get a copy)
     4. Account -> General -> copy your PUBLIC KEY
     5. Paste all three below. Until then, the form gracefully
        falls back to opening the customer's mail app (mailto).
     ========================================================= */
  const EMAILJS = {
    PUBLIC_KEY:  'YOUR_PUBLIC_KEY',
    SERVICE_ID:  'YOUR_SERVICE_ID',
    TEMPLATE_ID: 'YOUR_TEMPLATE_ID'
  };
  const emailjsReady =
    typeof emailjs !== 'undefined' &&
    EMAILJS.PUBLIC_KEY.indexOf('YOUR_') !== 0 &&
    EMAILJS.SERVICE_ID.indexOf('YOUR_') !== 0 &&
    EMAILJS.TEMPLATE_ID.indexOf('YOUR_') !== 0;
  if (emailjsReady) {
    try { emailjs.init({ publicKey: EMAILJS.PUBLIC_KEY }); } catch (e) {}
  }

  /* ---------- NAV translucent on scroll ---------- */
  const nav = document.getElementById('nav');
  const onScrollNav = () => nav.classList.toggle('scrolled', window.scrollY > 40);
  onScrollNav();
  window.addEventListener('scroll', onScrollNav, { passive: true });

  /* ---------- REVEAL on scroll ---------- */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }
  // Hero reveals fire immediately after load
  window.addEventListener('load', () => {
    document.querySelectorAll('.hero-content .reveal').forEach((el) => el.classList.add('in'));
  });


  /* =========================================================
     CRAFT — scroll-scrubbed 360° video + feature reveals
     ========================================================= */
  const craft = document.getElementById('craft');
  const craftVideo = document.querySelector('.craft-video');
  const craftFeatures = Array.from(document.querySelectorAll('.craft-feature'));
  let craftDuration = 0;
  let craftActive = false;
  let craftLooping = false;

  function craftProgress() {
    const rect = craft.getBoundingClientRect();
    const total = craft.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    // progress from when the section top hits 0 until its bottom scrolls up
    return Math.min(Math.max(-rect.top, 0), total) / total;
  }

  function updateFeatures(p) {
    craftFeatures.forEach((f) => {
      const at = parseFloat(f.dataset.at);
      f.classList.toggle('show', p >= at && p <= at + 0.24);
    });
  }

  // Drive the video frame from the scroll position. `smooth` eases toward the
  // target (used by the rAF loop); otherwise it snaps (used on load/resize).
  function seekToScroll(smooth) {
    const p = craftProgress();
    updateFeatures(p);
    if (craftDuration > 0) {
      const target = Math.max(0, Math.min(craftDuration - 0.03, p * craftDuration));
      if (smooth) {
        const cur = craftVideo.currentTime;
        const diff = target - cur;
        try { craftVideo.currentTime = Math.abs(diff) < 0.02 ? target : cur + diff * 0.25; } catch (e) {}
      } else {
        try { craftVideo.currentTime = target; } catch (e) {}
      }
    }
  }

  // Persistent rAF loop that runs only while the craft section is on screen.
  function craftLoop() {
    if (!craftActive) { craftLooping = false; return; }
    seekToScroll(true);
    requestAnimationFrame(craftLoop);
  }
  function startCraftLoop() {
    if (craftActive && !craftLooping) { craftLooping = true; requestAnimationFrame(craftLoop); }
  }

  // Priming: a paused video that has never played won't always paint a
  // seeked frame (notably Safari/iOS). A muted play→pause wakes the decoder.
  let craftPrimed = false;
  function primeCraft() {
    if (craftPrimed || !craftVideo) return;
    craftPrimed = true;
    const p = craftVideo.play();
    if (p && p.then) p.then(() => { craftVideo.pause(); seekToScroll(false); }).catch(() => { craftPrimed = false; });
    else { try { craftVideo.pause(); } catch (e) {} }
  }

  if (craftVideo) {
    craftVideo.addEventListener('loadedmetadata', () => { craftDuration = craftVideo.duration || 0; seekToScroll(false); });
    craftVideo.addEventListener('loadeddata', () => { craftDuration = craftVideo.duration || craftDuration; primeCraft(); });

    // Fetch the clip as a Blob so it is FULLY seekable regardless of how the
    // host serves it (many static servers don't advertise byte-range support,
    // which stops Chrome from scrubbing a streamed <video>). Blob URLs never
    // have that limitation, giving buttery frame-accurate scroll scrubbing.
    const srcEl = craftVideo.querySelector('source');
    const srcUrl = srcEl ? srcEl.getAttribute('src') : null;
    if (srcUrl && 'fetch' in window) {
      fetch(srcUrl)
        .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
        .then((blob) => {
          const url = URL.createObjectURL(blob);
          craftVideo.removeAttribute('preload');
          craftVideo.src = url;             // replaces the <source>
          craftVideo.load();
          craftVideo.addEventListener('loadeddata', () => {
            craftDuration = craftVideo.duration || craftDuration;
            primeCraft();
            seekToScroll(false);
          }, { once: true });
        })
        .catch(() => { /* fall back to the streamed <source> already set */ });
    }

    if ('IntersectionObserver' in window) {
      const cio = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          craftActive = e.isIntersecting;
          if (craftActive) { primeCraft(); startCraftLoop(); }
        });
      }, { threshold: 0 });
      cio.observe(craft);
    } else {
      // fallback: plain throttled scroll listener
      let ticking = false;
      window.addEventListener('scroll', () => {
        if (!ticking) { requestAnimationFrame(() => { seekToScroll(false); ticking = false; }); ticking = true; }
      }, { passive: true });
    }
    window.addEventListener('resize', () => seekToScroll(false));
    seekToScroll(false);
  }

  /* =========================================================
     GALLERY slider — buttons + snap + autoplay in view
     ========================================================= */
  const track = document.getElementById('sliderTrack');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');

  function slideStep() {
    const first = track.querySelector('.slide');
    if (!first) return track.clientWidth * 0.8;
    const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap || 26) || 26;
    return first.getBoundingClientRect().width + gap;
  }
  if (prevBtn && nextBtn && track) {
    nextBtn.addEventListener('click', () => track.scrollBy({ left: slideStep(), behavior: 'smooth' }));
    prevBtn.addEventListener('click', () => track.scrollBy({ left: -slideStep(), behavior: 'smooth' }));
  }

  // autoplay slide videos only while visible (perf + Apple feel)
  const slideVideos = document.querySelectorAll('.slide-media video[data-autoplay]');
  if ('IntersectionObserver' in window) {
    const vio = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        const v = e.target;
        if (e.isIntersecting) { v.play().catch(() => {}); }
        else { v.pause(); }
      });
    }, { threshold: 0.5 });
    slideVideos.forEach((v) => vio.observe(v));
  } else {
    slideVideos.forEach((v) => v.play().catch(() => {}));
  }

  /* =========================================================
     PREORDER form  ·  validation, ticket, confirmation
     ========================================================= */
  const form = document.getElementById('preorderForm');
  const modal = document.getElementById('successModal');
  const modalClose = document.getElementById('modalClose');
  const ticketNum = document.getElementById('ticketNum');
  const modalName = document.getElementById('modalName');
  const modalEmail = document.getElementById('modalEmail');

  function makeTicket() {
    const n = Math.floor(100000 + Math.random() * 900000); // 6 digits
    return 'ORCA-' + n;
  }

  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  }

  function buildMailto(fName, custEmail, ticket, reason) {
    const subject = `Your Orca preorder ${ticket}`;
    const body =
`Hi ${fName},

Thank you for preordering the Orca by HonterX.

Your preorder number: ${ticket}

Keep this number safe. We'll reference it when your Orca ships from the first drop.

Reason for joining: ${reason || 'None given'}

The era of the sea is here.
HonterX`;
    return `mailto:${encodeURIComponent(custEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  if (form) {
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();

      const firstName = form.firstName;
      const lastName = form.lastName;
      const email = form.email;
      const why = form.why;

      let ok = true;
      [firstName, lastName, email].forEach((el) => {
        const empty = !el.value.trim();
        const bad = el === email && !validEmail(el.value.trim());
        el.classList.toggle('invalid', empty || bad);
        if (empty || bad) ok = false;
      });
      if (!ok) {
        const firstBad = form.querySelector('.invalid');
        if (firstBad) firstBad.focus();
        return;
      }

      const ticket = makeTicket();
      const fName = firstName.value.trim();
      const lName = lastName.value.trim();
      const custEmail = email.value.trim();
      const reason = why.value.trim();

      // --- populate + open confirmation modal ---
      ticketNum.textContent = ticket;
      modalName.textContent = `Thanks, ${fName}. Your Orca is reserved.`;
      modalEmail.textContent = emailjsReady
        ? `Sending your confirmation to ${custEmail}…`
        : `A confirmation is on its way to ${custEmail}.`;
      openModal();

      if (emailjsReady) {
        // --- automatic delivery via EmailJS ---
        emailjs.send(EMAILJS.SERVICE_ID, EMAILJS.TEMPLATE_ID, {
          first_name: fName,
          last_name:  lName,
          email:      custEmail,
          ticket:     ticket,
          reason:     reason || 'None given'
        }).then(function () {
          modalEmail.textContent = `Confirmation sent to ${custEmail}.`;
        }).catch(function () {
          // network / config problem -> fall back to the mail client
          modalEmail.textContent = `Opening your mail app to confirm ${ticket}…`;
          setTimeout(function () { window.location.href = buildMailto(fName, custEmail, ticket, reason); }, 400);
        });
      } else {
        // --- no keys yet: open the customer's mail client pre-filled ---
        setTimeout(function () { window.location.href = buildMailto(fName, custEmail, ticket, reason); }, 900);
      }

      form.reset();
    });

    // clear invalid state as the user types
    form.querySelectorAll('input, textarea').forEach((el) => {
      el.addEventListener('input', () => el.classList.remove('invalid'));
    });
  }

  function openModal() {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
  }
  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

})();
