// If part of the site fails to download, retry once, then offer a reload instead of waiting forever.
addEventListener('error', function (e) {
  if (!e.target || e.target.tagName !== 'SCRIPT') return;
  var tried = true; try { tried = sessionStorage.getItem('retried'); sessionStorage.setItem('retried', '1'); } catch (x) { /* storage off */ }
  if (!tried) return location.reload();
  var p = document.querySelector('#main p'), b = document.createElement('button');
  p.textContent = 'Part of the cookbook didn’t download. '; b.className = 'btn'; b.textContent = 'Try again'; b.onclick = function () { location.reload(); }; p.append(b);
}, true);
