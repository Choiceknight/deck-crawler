'use strict';

/* Screen music. Menu, act, defeat, and victory tracks live in music/ and loop while the player stays on those screens. */
var MUSIC = (function () {
  var defeatAudio = null;
  var victoryAudio = null;
  var menuAudio = null;
  var actAudios = [null, null, null, null];
  var wanted = null;

  function makeAudio(id, src) {
    var audio = document.createElement('audio');
    audio.id = id;
    audio.src = src;
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.55;
    audio.setAttribute('playsinline', '');
    document.body.appendChild(audio);
    return audio;
  }

  function defeatEl() {
    if (!defeatAudio) defeatAudio = makeAudio('defeatmusic', 'music/defeat-loop.wav');
    return defeatAudio;
  }

  function victoryEl() {
    if (!victoryAudio) victoryAudio = makeAudio('victorymusic', 'music/victory-loop.wav');
    return victoryAudio;
  }

  function menuEl() {
    if (!menuAudio) menuAudio = makeAudio('menumusic', 'music/menu-loop.wav');
    return menuAudio;
  }

  function actEl(act) {
    var i = Math.max(0, Math.min(3, act | 0));
    if (!actAudios[i]) actAudios[i] = makeAudio('actmusic' + (i + 1), 'music/act' + (i + 1) + '-loop.wav');
    return actAudios[i];
  }

  function isMuted() {
    return typeof SFX !== 'undefined' && (SFX.muted() || SFX.musicVolume() <= 0);
  }

  function musicVolume() {
    if (typeof SFX === 'undefined') return 0.55;
    if (SFX.muted() || SFX.musicVolume() <= 0) return 0;
    return 0.55 * SFX.musicVolume();
  }

  function applyAudio(audio) {
    if (!audio) return;
    audio.volume = musicVolume();
    audio.muted = isMuted();
  }

  function play(audio) {
    audio.loop = true;
    applyAudio(audio);
    if (!audio.paused) return;
    var playPromise = audio.play();
    if (playPromise && playPromise.catch) playPromise.catch(function () {});
  }

  function stop(audio) {
    if (!audio) return;
    audio.pause();
    try { audio.currentTime = 0; } catch (e) {}
  }

  function stopAllExcept(keep) {
    if (defeatAudio !== keep) stop(defeatAudio);
    if (victoryAudio !== keep) stop(victoryAudio);
    if (menuAudio !== keep) stop(menuAudio);
    for (var i = 0; i < actAudios.length; i++) {
      if (actAudios[i] !== keep) stop(actAudios[i]);
    }
  }

  function playDefeat() {
    wanted = 'defeat';
    var audio = defeatEl();
    stopAllExcept(audio);
    play(audio);
  }

  function playVictory() {
    wanted = 'victory';
    var audio = victoryEl();
    stopAllExcept(audio);
    play(audio);
  }

  function playMenu() {
    wanted = 'menu';
    var audio = menuEl();
    stopAllExcept(audio);
    play(audio);
  }

  function playAct(act) {
    var i = Math.max(0, Math.min(3, act | 0));
    wanted = 'act' + (i + 1);
    var audio = actEl(i);
    stopAllExcept(audio);
    play(audio);
  }

  function stopAll() {
    wanted = null;
    stopAllExcept(null);
  }

  function resume() {
    if (wanted === 'defeat') play(defeatEl());
    else if (wanted === 'victory') play(victoryEl());
    else if (wanted === 'menu') play(menuEl());
    else if (wanted && wanted.indexOf('act') === 0) play(actEl(+wanted.slice(3) - 1));
  }

  function syncMute() {
    applyAudio(defeatAudio);
    applyAudio(victoryAudio);
    applyAudio(menuAudio);
    for (var i = 0; i < actAudios.length; i++) applyAudio(actAudios[i]);
  }

  document.addEventListener('pointerdown', resume);
  document.addEventListener('keydown', resume);

  return {
    playDefeat: playDefeat,
    playVictory: playVictory,
    playMenu: playMenu,
    playAct: playAct,
    stop: stopAll,
    resume: resume,
    syncMute: syncMute,
  };
})();
