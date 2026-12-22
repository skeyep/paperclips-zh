/**
 * SaveManager - 存档导入导出插件
 * 将所有存档槽位和声望数据打包为JSON文件，支持导入恢复
 */
(function () {
  var SAVE_KEYS = [
    'saveGame', 'saveGame1', 'saveGame2',
    'saveProjectsUses', 'saveProjectsUses1', 'saveProjectsUses2',
    'saveProjectsFlags', 'saveProjectsFlags1', 'saveProjectsFlags2',
    'saveProjectsActive', 'saveProjectsActive1', 'saveProjectsActive2',
    'saveStratsActive', 'saveStratsActive1', 'saveStratsActive2',
    'savePrestige'
  ];

  function collectSaveData() {
    var data = {};
    for (var i = 0; i < SAVE_KEYS.length; i++) {
      var key = SAVE_KEYS[i];
      var value = localStorage.getItem(key);
      if (value !== null) {
        data[key] = value;
      }
    }
    return data;
  }

  function exportSave(slot) {
    // Exporting the current game must not overwrite manual backups.
    if (typeof slot === 'number') {
      save(slot);
    } else {
      save(0);
    }

    var data = collectSaveData();
    var count = Object.keys(data).length;

    if (count === 0) {
      displayMessage('没有可导出的存档');
      return;
    }

    var exportObj = {
      game: 'Universal Paperclips',
      version: 'zh-1.0',
      date: new Date().toISOString(),
      slots: data
    };

    var json = JSON.stringify(exportObj, null, 2);
    var blob = new Blob([json], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'paperclips_save_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    displayMessage('已导出存档');
  }

  function importSave() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = function (e) {
      var file = e.target.files[0];
      if (!file) return;

      var reader = new FileReader();
      reader.onload = function (event) {
        try {
          var importObj = JSON.parse(event.target.result);

          const slots = importObj && importObj.slots;
          if (!slots || !slots.saveGame || Object.keys(slots).some(key => !SAVE_KEYS.includes(key))) {
            displayMessage('存档格式无效');
            return;
          }
          const game = JSON.parse(slots.saveGame);
          if (!game || !Number.isFinite(game.clips) || !Array.isArray(game.stocks)) {
            displayMessage('游戏数据无效');
            return;
          }
          for (const key of ['saveProjectsUses','saveProjectsFlags','saveProjectsActive','saveStratsActive']) {
            if (!Array.isArray(JSON.parse(slots[key]))) throw new Error();
          }
          if (!confirm('导入将覆盖当前进度，确定继续吗？')) return;
          // A delayed reload leaves time for an autosave to undo the import.
          const previous = collectSaveData();
          try {
            for (const [key, value] of Object.entries(slots)) {
              JSON.parse(value);
              localStorage.setItem(key, value);
            }
            if (!slots.savePrestige) localStorage.removeItem('savePrestige');
          } catch (err) {
            for (const key of SAVE_KEYS) {
              if (key in previous) localStorage.setItem(key, previous[key]);
              else localStorage.removeItem(key);
            }
            throw err;
          }
          location.reload();
        } catch (err) {
          displayMessage('存档导入失败，请检查文件和浏览器存储空间');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  Paperclips.PluginManager.register({
    id: 'SaveManager',

    panels: {
      saveManagerPanel: {
        column: ViewManager.Columns.EXTRA,
        name: '存档管理',
        template: `
          <p style="margin-bottom:8px"><b>导出存档</b></p>
          <button id="exportAllBtn" class="button2" onclick="exportAllSaves()" style="width:100%;margin-bottom:4px">导出全部存档</button>
          <button id="exportSlot0Btn" class="button2" onclick="exportSlot(0)" style="width:100%;margin-bottom:4px">导出自动存档</button>
          <button id="exportSlot1Btn" class="button2" onclick="exportSlot(1)" style="width:100%;margin-bottom:4px">导出存档槽位 1</button>
          <button id="exportSlot2Btn" class="button2" onclick="exportSlot(2)" style="width:100%;margin-bottom:12px">导出存档槽位 2</button>
          <hr style="border-color:#555">
          <p style="margin-bottom:8px"><b>导入存档</b></p>
          <button id="importSaveBtn" class="button2" onclick="importSaveFromFile()" style="width:100%">导入存档</button>
          <p style="font-size:11px;color:#888;margin-top:8px">导入将覆盖当前进度</p>
        `
      }
    }
  });

  // 暴露到全局作用域供按钮调用
  window.exportAllSaves = function () { exportSave('all'); };
  window.exportSlot = function (n) { exportSave(n); };
  window.importSaveFromFile = function () { importSave(); };
})();
