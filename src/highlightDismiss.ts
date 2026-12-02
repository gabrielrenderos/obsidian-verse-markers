// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2025 Gabriel Renderos

/**
 * highlightDismiss.ts
 * Clears reading-view and Live Preview verse highlights after navigation.
 * Default: auto-fade after a short timer; optional keep-until-click mode.
 */

import type { Plugin } from "obsidian";
import type { VerseMarkersSettings } from "./settings";
import { setVerseHighlightActive } from "./nativeFlash";

/** How long the navigation highlight stays visible in timed mode. */
const VERSE_FLASH_AUTO_MS = 2000;

const dismissHandlers: Array<() => void> = [];
let getSettings: (() => VerseMarkersSettings) | null = null;
let dismissTimer: number | null = null;
/** Document whose next click clears the highlight (keep-until-click mode). */
let clickDocument: Document | null = null;

/** Supplies plugin settings to the highlight-dismiss module. */
export function configureVerseHighlightBehavior(
  getter: () => VerseMarkersSettings
): void {
  getSettings = getter;
}

function keepHighlightUntilClick(): boolean {
  return getSettings?.().keepHighlightUntilClick ?? false;
}

/** Cancels whatever was going to clear the highlight: the timer or a click. */
function stopWaiting(): void {
  if (dismissTimer !== null) {
    window.clearTimeout(dismissTimer);
    dismissTimer = null;
  }
  clickDocument?.removeEventListener("mouseup", onMouseUp, { capture: true });
  clickDocument = null;
}

/** Register a callback invoked when the active verse highlight is dismissed. */
export function onVerseHighlightDismiss(handler: () => void): () => void {
  dismissHandlers.push(handler);
  return () => {
    const i = dismissHandlers.indexOf(handler);
    if (i !== -1) dismissHandlers.splice(i, 1);
  };
}

/** Clears custom verse highlights. */
export function dismissVerseHighlight(): void {
  stopWaiting();
  for (const handler of dismissHandlers) handler();
  setVerseHighlightActive(false);
}

/**
 * Call once the navigation highlight is visible in `doc`. Starts the
 * auto-dismiss timer or, in keep-until-click mode, waits for a click there.
 *
 * The listener is added to the document that shows the highlight, when it
 * shows. Don't attach it to `activeDocument` at load: Settings opens in its
 * own window, so updating or toggling the plugin there loads it with that
 * window active, and the listener is lost as soon as Settings closes.
 */
export function notifyVerseHighlightShown(doc: Document): void {
  stopWaiting();
  if (keepHighlightUntilClick()) {
    clickDocument = doc;
    doc.addEventListener("mouseup", onMouseUp, { capture: true });
    return;
  }
  dismissTimer = window.setTimeout(dismissVerseHighlight, VERSE_FLASH_AUTO_MS);
}

/**
 * Clears the highlight once the click is over, not on mousedown: clearing
 * redraws the highlighted text, and a link replaced under the pointer
 * mid-click never opens.
 */
function onMouseUp(): void {
  stopWaiting();
  dismissTimer = window.setTimeout(dismissVerseHighlight, 0);
}

/** Drops a pending timer or click listener when the plugin unloads. */
export function registerVerseHighlightDismiss(plugin: Plugin): void {
  plugin.register(stopWaiting);
}
