/**
 * Sharable documentation runtime:
 * - Client-side syntax highlighting (zero external deps, matching website/developers pattern)
 * - Copy-to-clipboard button on code blocks + deep-link copy on reference entries
 * - Scroll spy on sticky sidebar navigation
 * - Instant sidebar search/filter
 * - Mobile "On this page" drawer toggle
 */
(function () {
  // ---- 1. Single-pass Lightweight Syntax Highlighter (safe HTML escaping, zero nested tokens)
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function span(cls, text) {
    return '<span class="tok-' + cls + '">' + esc(text) + '</span>';
  }
  function scan(str, re, format) {
    var out = '';
    var last = 0;
    var m;
    re.lastIndex = 0;
    while ((m = re.exec(str)) !== null) {
      if (m.index > last) out += esc(str.slice(last, m.index));
      out += format(m);
      last = re.lastIndex;
      if (m[0].length === 0) re.lastIndex += 1;
    }
    if (last < str.length) out += esc(str.slice(last));
    return out;
  }

  function highlight(raw, lang) {
    if (lang === 'json') {
      return scan(
        raw,
        /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,
        function (m) {
          if (m[1]) return m[2] ? span('key', m[1]) + esc(m[2]) : span('st', m[1]);
          if (m[3]) return span('kw', m[3]);
          return span('num', m[0]);
        }
      );
    }
    if (lang === 'bash' || lang === 'sh') {
      return scan(
        raw,
        /(#[^\n]*)|('[^']*'|"(?:\\.|[^"\\])*")|\b(curl|sharable|claude|npx|pnpm|export)\b|(\s)(--?[a-zA-Z0-9-]+)/g,
        function (m) {
          if (m[1]) return span('cm', m[1]);
          if (m[2]) return span('st', m[2]);
          if (m[3]) return span('fn', m[3]);
          if (m[5]) return esc(m[4]) + span('kw', m[5]);
          return esc(m[0]);
        }
      );
    }
    if (lang === 'yaml' || lang === 'yml') {
      return raw.split('\n').map(function (line) {
        if (/^\s*#/.test(line)) return span('cm', line);
        var km = line.match(/^(\s*(?:-\s+)?)([a-zA-Z0-9_$-]+)(:)(.*)$/);
        if (!km) return esc(line);
        var restHtml = scan(
          km[4],
          /(#[^\n]*)|('[^']*'|"(?:\\.|[^"\\])*")|\b(true|false|null)\b|\b(\d+(?:\.\d+)?)\b/g,
          function (rm) {
            if (rm[1]) return span('cm', rm[1]);
            if (rm[2]) return span('st', rm[2]);
            if (rm[3]) return span('kw', rm[3]);
            if (rm[4]) return span('num', rm[4]);
            return esc(rm[0]);
          }
        );
        return esc(km[1]) + span('key', km[2]) + esc(km[3]) + restHtml;
      }).join('\n');
    }
    if (lang === 'ts' || lang === 'js') {
      return scan(
        raw,
        /(\/\/[^\n]*)|(`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")|\b(import|export|from|const|let|var|async|await|return|if|else|for|of|new|throw|try|catch|type|interface|true|false|null|undefined)\b|\b(defineFunction|defineRenderer|defineComponent|defineConnector|respond|ValidationError|createTestHost|connectorRoutes)\b|\b(\d+(?:\.\d+)?)\b/g,
        function (m) {
          if (m[1]) return span('cm', m[1]);
          if (m[2]) return span('st', m[2]);
          if (m[3]) return span('kw', m[3]);
          if (m[4]) return span('fn', m[4]);
          if (m[5]) return span('num', m[5]);
          return esc(m[0]);
        }
      );
    }
    return esc(raw);
  }

  document.querySelectorAll('.code pre code').forEach(function (el) {
    var m = (el.className || '').match(/lang-([a-z]+)/);
    var raw = el.textContent || '';
    el.setAttribute('data-raw', raw);
    if (m) el.innerHTML = highlight(raw, m[1]);
  });

  // ---- 2. Copy button on every .code block
  document.querySelectorAll('.code').forEach(function (box) {
    var bar = box.querySelector('.code-bar');
    var codeEl = box.querySelector('pre code');
    if (!bar || !codeEl || bar.querySelector('.code-copy')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy';
    btn.textContent = 'Copy';
    btn.setAttribute('aria-label', 'Copy code snippet');
    btn.addEventListener('click', function () {
      var text = codeEl.getAttribute('data-raw') || codeEl.textContent || '';
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(function () {
        btn.textContent = 'Copied';
        btn.classList.add('copied');
        setTimeout(function () {
          btn.textContent = 'Copy';
          btn.classList.remove('copied');
        }, 1600);
      }).catch(function () {});
    });
    bar.appendChild(btn);
  });

  // ---- 3. Copy deep-link anchor on Reference entries
  document.querySelectorAll('.anchor-btn').forEach(function (link) {
    link.addEventListener('click', function (e) {
      var href = link.getAttribute('href');
      if (!href || href.charAt(0) !== '#') return;
      var url = location.origin + location.pathname + href;
      if (navigator.clipboard) {
        e.preventDefault();
        history.replaceState(null, '', href);
        var target = document.querySelector(href);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        navigator.clipboard.writeText(url).then(function () {
          var prev = link.textContent;
          link.textContent = 'Copied link';
          setTimeout(function () { link.textContent = prev; }, 1400);
        }).catch(function () {});
      }
    });
  });

  // ---- 4. Sidebar Scroll Spy
  var sidenav = document.querySelector('nav.doc-sidenav');
  if (sidenav) {
    var navLinks = Array.prototype.slice.call(sidenav.querySelectorAll('a[href^="#"]'));
    var byId = new Map();
    navLinks.forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      if (id) byId.set(id, a);
    });

    var current = null;
    function setActive(a) {
      if (!a || a === current) return;
      if (current) current.classList.remove('on');
      current = a;
      current.classList.add('on');
      if (sidenav.offsetParent !== null) {
        current.scrollIntoView({ block: 'nearest' });
      }
    }

    if ('IntersectionObserver' in window && byId.size > 0) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var a = byId.get(entry.target.id);
            if (a) setActive(a);
          }
        });
      }, { rootMargin: '-12% 0px -76% 0px', threshold: 0 });

      byId.forEach(function (_a, id) {
        var el = document.getElementById(id);
        if (el) io.observe(el);
      });
    }

    // ---- 5. Sidebar Search Filter
    var searchInput = document.getElementById('docNavSearch');
    if (searchInput) {
      var groups = Array.prototype.slice.call(sidenav.querySelectorAll('.doc-nav-group'));
      searchInput.addEventListener('input', function () {
        var q = searchInput.value.trim().toLowerCase();
        groups.forEach(function (group) {
          var links = Array.prototype.slice.call(group.querySelectorAll('a'));
          var shown = 0;
          links.forEach(function (a) {
            var text = (a.textContent || '').toLowerCase();
            var match = !q || text.indexOf(q) !== -1;
            a.hidden = !match;
            if (match) shown += 1;
          });
          group.hidden = shown === 0;
        });
      });
    }

    // ---- 6. Mobile TOC Toggle
    var tocBtn = document.getElementById('docTocToggle');
    if (tocBtn) {
      var setTocOpen = function (open) {
        sidenav.classList.toggle('open', open);
        tocBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        tocBtn.textContent = open ? 'Close contents' : 'On this page';
        document.body.style.overflow = open ? 'hidden' : '';
      };
      tocBtn.addEventListener('click', function () {
        setTocOpen(!sidenav.classList.contains('open'));
      });
      sidenav.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('a') && sidenav.classList.contains('open')) {
          setTocOpen(false);
        }
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && sidenav.classList.contains('open')) setTocOpen(false);
      });
    }
  }
})();
