/**
 * Salesforce KR - AIforce Booth 체험 허브 래퍼
 * File: aiforce-booth-v1.js
 * CMS: sf/open (defer 로드 대응)
 */
(function () {
  'use strict';

  var CONFIG = {
    // GitHub 저장소명을 실제 저장소명으로 교체하세요.
    boothHtmlUrl: 'https://cdn.jsdelivr.net/gh/salesforcekrweb-cyber/[저장소명]@main/index.html',
    ccFallbackUrl: 'https://foodforce-aiforce.pages.dev/s/sIHy5fhHo-y3bPe3cLT3Aqn5Ho1Z_l5eyhLa7Gy07Gg'
  };

  /**
   * 원본 index.html 내부에 주입할 경량 브리지 코드
   * 1) Command Center 카드의 새 탭 문구/화살표 제거 및 클릭 가로채기
   * 2) 데모 진입/복귀(hashchange) 상태를 부모 페이지에 전달
   */
  var BRIDGE_SNIPPET =
    '<style>' +
      '.cc-tile::after{content:"체험 가능"!important;}' +
    '</style>' +
    '<script>' +
    '(function(){' +
      'function patchCommandCenter(){' +
        'var cc=document.querySelector(".cc-tile");' +
        'if(!cc||cc.dataset.sfPatched)return;' +
        'cc.dataset.sfPatched="1";' +
        'cc.removeAttribute("target");' +
        'cc.removeAttribute("rel");' +
        'var sp=cc.querySelector("span");' +
        'if(sp){sp.textContent=sp.textContent.replace(/\\s*·\\s*새 탭에서 열립니다/g,"");}' +
        'cc.addEventListener("click",function(e){' +
          'e.preventDefault();' +
          'window.parent.postMessage({type:"SF_AIFORCE_OPEN_CC",url:cc.getAttribute("href")}, "*");' +
        '});' +
      '}' +
      'function notifyRoute(){' +
        'var h=(location.hash||"").replace(/^#/,"");' +
        'window.parent.postMessage({type:"SF_AIFORCE_ROUTE",inDemo:Boolean(h)}, "*");' +
      '}' +
      'patchCommandCenter();' +
      'notifyRoute();' +
      'window.addEventListener("hashchange",notifyRoute);' +
      'document.addEventListener("DOMContentLoaded",patchCommandCenter);' +
    '})();' +
    '<\/script>';

  function injectBridge(rawHtml) {
    if (rawHtml.indexOf('</body>') !== -1) {
      return rawHtml.replace('</body>', BRIDGE_SNIPPET + '</body>');
    }
    return rawHtml + BRIDGE_SNIPPET;
  }

  function initBooth() {
    var root = document.querySelector('.sf-aiforce-booth');
    if (!root || root.dataset.initialized === 'true') return;
    root.dataset.initialized = 'true';

    var frame = root.querySelector('.sf-aiforce-frame');
    var loader = root.querySelector('.sf-aiforce-loader');
    var errorBox = root.querySelector('.sf-aiforce-error');
    var retryBtn = root.querySelector('.sf-aiforce-retry');
    var fsBtn = root.querySelector('.sf-aiforce-fs-btn');

    var ccLayer = root.querySelector('.sf-aiforce-cc-layer');
    var ccFrame = root.querySelector('.sf-aiforce-cc-frame');
    var ccLoader = root.querySelector('.sf-aiforce-cc-loader');
    var ccCloseBtn = root.querySelector('.sf-aiforce-cc-close');

    var manualFullscreen = false;
    var inDemoMode = false;

    function syncFullscreenState() {
      var active = manualFullscreen || inDemoMode;
      root.classList.toggle('is-fullscreen', active);
      document.documentElement.classList.toggle('sf-aiforce-lock', active || ccLayer.classList.contains('is-open'));
      if (fsBtn) {
        fsBtn.textContent = active ? '기본 화면으로' : '전체 화면';
        fsBtn.setAttribute('aria-pressed', String(active));
      }
    }

    function openCommandCenter(url) {
      var targetUrl = url || CONFIG.ccFallbackUrl;
      ccLayer.classList.add('is-open');
      ccLayer.setAttribute('aria-hidden', 'false');
      if (ccLoader) ccLoader.hidden = false;
      ccFrame.src = targetUrl;
      syncFullscreenState();
    }

    function closeCommandCenter() {
      ccLayer.classList.remove('is-open');
      ccLayer.setAttribute('aria-hidden', 'true');
      ccFrame.src = 'about:blank';
      syncFullscreenState();
    }

    function loadBoothHtml() {
      if (errorBox) errorBox.hidden = true;
      if (loader) loader.hidden = false;

      fetch(CONFIG.boothHtmlUrl, { cache: 'default' })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.text();
        })
        .then(function (html) {
          frame.srcdoc = injectBridge(html);
        })
        .catch(function (err) {
          console.error('[AIforce Booth] Load failed:', err);
          if (loader) loader.hidden = true;
          if (errorBox) errorBox.hidden = false;
        });
    }

    frame.addEventListener('load', function () {
      if (loader) loader.hidden = true;
    });

    ccFrame.addEventListener('load', function () {
      if (ccLoader) ccLoader.hidden = true;
    });

    if (retryBtn) {
      retryBtn.addEventListener('click', loadBoothHtml);
    }

    if (fsBtn) {
      fsBtn.addEventListener('click', function () {
        if (inDemoMode && !manualFullscreen) {
          inDemoMode = false;
        } else {
          manualFullscreen = !manualFullscreen;
        }
        syncFullscreenState();
      });
    }

    if (ccCloseBtn) {
      ccCloseBtn.addEventListener('click', closeCommandCenter);
    }

    window.addEventListener('message', function (e) {
      var data = e.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'SF_AIFORCE_OPEN_CC') {
        openCommandCenter(data.url);
      } else if (data.type === 'SF_AIFORCE_ROUTE') {
        inDemoMode = Boolean(data.inDemo);
        if (!inDemoMode) manualFullscreen = false;
        syncFullscreenState();
      }
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && ccLayer.classList.contains('is-open')) {
        closeCommandCenter();
      }
    });

    loadBoothHtml();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBooth);
  } else {
    initBooth();
  }
})();