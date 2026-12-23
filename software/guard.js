(function () {
  var KEY = 'demo_software_access';
  var ok = false;
  try { ok = sessionStorage.getItem(KEY) === 'granted'; } catch (e) {}
  if (ok) return;
  var path = location.pathname.replace(/^.*\/software\//, '').replace(/^\/+/, '');
  var m = path.match(/^(dlpstudio|tuotuo-opc|pixelreader)(\/|$)/);
  var next = m ? m[1] + '/' : '';
  location.replace('../?next=' + encodeURIComponent(next));
})();
