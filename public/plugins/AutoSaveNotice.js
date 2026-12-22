/**
 * NOTE: This plugin must be loaded BEFORE the main.js payload
 */
(function () {
  let originalSave = window.save;

  let timer;
  window.save = function save(slot = 0) {
    originalSave(slot);
    const status = document.getElementById('saveStatus');
    status.textContent = '已保存';
    clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ''; }, 2400);
  };

  window.addEventListener('load', () => {
    Paperclips.PluginManager.register({
      id: 'AutoSaveNotice'
    });
  })
})();
