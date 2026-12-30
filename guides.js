const players = document.querySelectorAll('.guide audio, .guide video, #listen audio, .demo-film video');
players.forEach(player => player.addEventListener('play', () => {
  players.forEach(other => {
    if (other !== player) other.pause();
  });
}));
