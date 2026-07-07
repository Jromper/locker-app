(function() {
  var ov = document.getElementById('pokeball-overlay');
  if (!ov) { document.body.classList.add('page-load'); return; }
  if (sessionStorage.getItem('internalNav')) {
    sessionStorage.removeItem('internalNav');
    if (ov.parentNode) ov.parentNode.removeChild(ov);
    document.body.classList.add('page-load');
    return;
  }

  var loader = document.getElementById('pokeball-loader');
  var rEl = document.getElementById('pokeball-r');
  var textEl = document.getElementById('locker-text-reveal');
  var pContainer = loader.querySelector('.pokeball-particles');

  // Generate particles
  var colors = ['#ffde00', '#cc0000', '#ffffff', '#888888', '#2a2a2a'];
  for (var i = 0; i < 16; i++) {
    var angle = (i / 16) * 360;
    var dist = 80 + Math.random() * 60;
    var rad = angle * Math.PI / 180;
    var px = Math.cos(rad) * dist;
    var py = Math.sin(rad) * dist;
    var size = 6 + Math.random() * 6;
    var c = colors[Math.floor(Math.random() * colors.length)];
    var delay = Math.random() * 0.3;
    var p = document.createElement('div');
    p.className = 'pokeball-particle';
    p.style.cssText = 'width:'+size+'px;height:'+size+'px;background:'+c+';--px:'+px+'px;--py:'+py+'px;animation-delay:'+delay+'s';
    pContainer.appendChild(p);
  }

  function animStep(step, cb) { setTimeout(cb, step * 1000); }

  animStep(0.7, function() {
    loader.classList.add('wobble');
    rEl.classList.add('glow');
  });

  animStep(2.2, function() {
    loader.classList.remove('wobble');
    loader.classList.add('open');
  });

  animStep(2.6, function() {
    textEl.classList.add('show');
  });

  animStep(2.8, function() {
    var ps = pContainer.querySelectorAll('.pokeball-particle');
    for (var i = 0; i < ps.length; i++) ps[i].classList.add('burst');
  });

  animStep(3.4, function() {
    ov.classList.add('fade-out');
  });

  animStep(4.1, function() {
    if (ov.parentNode) ov.parentNode.removeChild(ov);
    document.body.classList.add('page-load');
    if (window.afterLoader) window.afterLoader();
  });
})();
