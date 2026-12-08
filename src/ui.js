export function setupUI(onChange) {
  const countSlider = document.querySelector('#fish-count');
  const speedSlider = document.querySelector('#speed');
  const themeToggle = document.querySelector('#theme-toggle');
  const countValue = document.querySelector('#fish-count-value');
  const speedValue = document.querySelector('#speed-value');

  countSlider.addEventListener('input', () => {
    countValue.textContent = countSlider.value;
    onChange({ count: Number(countSlider.value) });
  });
  speedSlider.addEventListener('input', () => {
    speedValue.textContent = `${Number(speedSlider.value).toFixed(1)}×`;
    onChange({ speed: Number(speedSlider.value) });
  });
  themeToggle.addEventListener('click', () => onChange({ night: !document.body.classList.contains('night') }));

  return {
    applySettings(state) {
      countSlider.value = String(state.count);
      speedSlider.value = String(state.speed);
      countValue.textContent = String(state.count);
      speedValue.textContent = `${Number(state.speed).toFixed(1)}×`;
      document.body.classList.toggle('night', state.night);
      themeToggle.textContent = state.night ? '☾' : '☼';
    },
  };
}
