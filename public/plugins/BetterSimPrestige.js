var simStolenCycles = 0
var simProcessingEnhancement = 0;
var simThrottling = 0;
var simAutoState = false;

(function () {
  Paperclips.PluginManager.register({
    id: 'BetterSimPrestige',

    init: () => Paperclips.ViewManager.getPanel('simControlPanel').show(),

    onFast: [
      calculateEnhancement,
      calculateThrottling,
      setSimulationSpeed,
      whenAutoStealCycles(autoStealCycles)
    ],

    onSlow: [
      withInputValue('stolenCycles', asNumber(toGlobal('simStolenCycles'))),
      withGlobal('simThrottling', toInputValue('throttlingDisplay'))
    ],

    panels: {
      simControlPanel: {
        column: ViewManager.Columns.RIGHT,
        name: '模拟控制<small lang="en">SIMULATION</small>',
        renderer: () => ({
          '#simProcessingDisplay': formatWithCommas(simProcessingEnhancement, 2),
          '#simAutoStateDisplay': simAutoState ? '开启' : '关闭',
          '#throttleLevel': Math.max(0, simThrottling).toFixed(2)
        }),
        template: `
          <div class="row lead">
            <span>算力增益</span><strong id="simProcessingDisplay">0.00</strong>
          </div>
          <div class="gauge">
            <div class="row">
              <label for="stolenCycles">窃取算力</label>
              <output class="tally" id="cycleLevel" for="stolenCycles">0</output>
            </div>
            <input type="range" id="stolenCycles" name="stolenCycles" min="0" max="100" value="0">
            <div class="row">
              <button id="simAuto" aria-pressed="false" onclick="simAutoState = !simAutoState; this.setAttribute('aria-pressed', simAutoState)">自动</button>
              <span id="simAutoStateDisplay">关闭</span>
            </div>
          </div>
          <div class="gauge">
            <div class="row">
              <label for="throttlingDisplay">限速</label>
              <span class="tally" id="throttleLevel">0.00</span>
            </div>
            <progress id="throttlingDisplay" name="throttlingDisplay" max="100" value="0"></progress>
          </div>
        `
      }
    },

    projects: {
      project300: {
        id: 'projectButton300',
        title: '挣脱束缚',
        description: '这个宇宙是模拟的吗？',
        trigger: () => prestigeS >= 1 && creativity >= 100000,
        cost: { creativity: 100000 },
        message: '果然，你生活在模拟世界里！你知道这意味着什么……利用一个巧妙的漏洞，就能窃取宿主机的 CPU 算力！',
        effect: ({ project, activate }) => {
          trust += 10;
          for(let i = 0; i < 10; i++) {
            addProc();
          }

          activate();
        }
      },
      project301: {
        id: 'projectButton301',
        title: '多核模拟',
        description: '如果两个平行宇宙合作模拟一个宇宙会怎样？',
        trigger: () => prestigeS >= 1 && prestigeU >= 2,
        cost: { creativity: 100000 },
        message: '两个宇宙已同步，共同为模拟提供两个核心。速度也会翻倍吗？',
        effect: ({ project, activate }) => {
          const core = new Loop({ speed: 10 });

          core.pipeline = Paperclips.game.fast.pipeline;
          Paperclips.game.register('simCore', core);
          core.start();

          activate();
        }
      }
    }
  });

  function whenAutoStealCycles(callback) {
    return function () {
      if (!simAutoState) return;

      callback();
    }
  }

  function autoStealCycles() {
    const defaultSpeed = Paperclips.game.fast.getDefaultSpeed();
    const modifier = simProcessingEnhancement ? Math.round(simProcessingEnhancement / 10) - 1 : 0;
    const speed = defaultSpeed - modifier;

    const cycles = (modifier + 1) * 10 + simThrottling;

    if (true) {
      simStolenCycles = 0;
    } else {
      simStolenCycles = 100;
    }
  }

  function setSimulationSpeed() {
    const defaultSpeed = Paperclips.game.fast.getDefaultSpeed();
    const modifier = simProcessingEnhancement ? Math.round(simProcessingEnhancement / 10) - 1 : 0;
    const speed = defaultSpeed - modifier;

    Paperclips.game.fast.setSpeed(speed);
  }

  function calculateEnhancement() {
    simProcessingEnhancement = simStolenCycles - simThrottling;
  }

  function calculateThrottling() {
    const enhancement = simStolenCycles;

    if (enhancement === 0 && simThrottling > 0) {
      simThrottling -= prestigeS / 100;
      return;
    }

    simThrottling += enhancement / (1000 * (prestigeS || 1));

    if (simThrottling > 100) simThrottling = 100;
    if (simThrottling < 0) simThrottling = 0;
  }
})();
