// ==UserScript==
// @name         Translation Crash Guard
// @namespace    http://tampermonkey.net/
// @version      2026-12-13_1.0.1
// @description  Prevent machine-translation DOM rewrites from crashing dynamic web applications.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/TranslationCrashGuard.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/TranslationCrashGuard.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=www.microsoft.com
// @match        http://*/*
// @match        https://*/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

// BEGIN TM SCRIPT VERSION REGISTRY
;(function register(record) {
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
})({"name":"Translation Crash Guard","version":"2026-12-13_1.0.1","namespace":"http://tampermonkey.net/","bundledIn":null});
// END TM SCRIPT VERSION REGISTRY

(function() {
    'use strict';

    if (typeof Node !== 'function' || !Node.prototype) {
        return;
    }

    const patchMarker = Symbol.for('translation-crash-guard-patched');
    if (Node.prototype[patchMarker]) {
        return;
    }

    const originalRemoveChild = Node.prototype.removeChild;
    const originalInsertBefore = Node.prototype.insertBefore;

    Object.defineProperty(Node.prototype, patchMarker, {
        configurable: false,
        enumerable: false,
        value: true
    });

    Node.prototype.removeChild = function(child) {
        if (child?.parentNode !== this) {
            console.warn('Translation Crash Guard skipped removeChild for a node moved by page translation.', child, this);
            return child;
        }
        return originalRemoveChild.apply(this, arguments);
    };

    Node.prototype.insertBefore = function(newNode, referenceNode) {
        if (referenceNode && referenceNode.parentNode !== this) {
            console.warn('Translation Crash Guard skipped insertBefore for a reference node moved by page translation.', referenceNode, this);
            return newNode;
        }
        return originalInsertBefore.apply(this, arguments);
    };
})();
