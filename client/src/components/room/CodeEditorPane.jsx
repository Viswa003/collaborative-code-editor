import React, { useRef, useEffect, useCallback } from 'react';
import AceEditor from 'react-ace';

// Import Ace modes for every supported language
import 'ace-builds/src-noconflict/mode-javascript';
import 'ace-builds/src-noconflict/mode-typescript';
import 'ace-builds/src-noconflict/mode-python';
import 'ace-builds/src-noconflict/mode-html';
import 'ace-builds/src-noconflict/mode-css';
import 'ace-builds/src-noconflict/mode-java';
import 'ace-builds/src-noconflict/mode-c_cpp';
import 'ace-builds/src-noconflict/mode-csharp';
import 'ace-builds/src-noconflict/mode-golang';
import 'ace-builds/src-noconflict/mode-rust';
import 'ace-builds/src-noconflict/mode-ruby';
import 'ace-builds/src-noconflict/mode-php';
import 'ace-builds/src-noconflict/mode-swift';
import 'ace-builds/src-noconflict/mode-kotlin';
import 'ace-builds/src-noconflict/mode-json';
import 'ace-builds/src-noconflict/mode-markdown';
import 'ace-builds/src-noconflict/mode-sql';

// Import Ace themes
import 'ace-builds/src-noconflict/theme-one_dark';
import 'ace-builds/src-noconflict/theme-tomorrow_night';
import 'ace-builds/src-noconflict/theme-dracula';
import 'ace-builds/src-noconflict/theme-monokai';
import 'ace-builds/src-noconflict/theme-github_dark';
import 'ace-builds/src-noconflict/theme-github';
import 'ace-builds/src-noconflict/theme-chrome';

// Extensions
import 'ace-builds/src-noconflict/ext-language_tools';

import { EDITOR_THEMES, LANGUAGES, getLanguageInfo } from '../../config/languages';

const ACE_MODE_ALIASES = {
  go: 'golang',
};

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hexToRgba(hex = '#6366f1', alpha = 0.22) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(99, 102, 241, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function CodeEditorPane({
  files,
  activeFile,
  onSelectFile,
  onCodeChange,
  onLanguageChange,
  onCursorMove,
  editorTheme,
  onEditorThemeChange,
  fontSize,
  onFontSizeChange,
  wordWrap,
  onToggleWordWrap,
  cursorPos,
  remoteCursors,
  typingUsers,
  onRunShortcut,
  onSnapshotShortcut,
}) {
  const editorRef = useRef(null);
  const markerIdRef = useRef(null);
  const cursorsRef = useRef([]);
  const typingSetRef = useRef(new Set());

  const language = activeFile?.language || 'javascript';
  const aceMode = ACE_MODE_ALIASES[language] || language;
  const code = activeFile?.content ?? '';

  const lineCount = code.split('\n').length;
  const activeTypers = typingUsers.filter((t) => t.target === 'editor');
  const activeCursors = Object.values(remoteCursors || {}).filter(
    (c) => c.fileId === activeFile?.fileId
  );

  // Keep refs in sync for the Ace dynamic marker renderer
  useEffect(() => {
    cursorsRef.current = activeCursors;
    typingSetRef.current = new Set(activeTypers.map((t) => t.username));
    const editor = editorRef.current?.editor;
    if (editor) {
      editor.renderer.updateFrontMarkers();
    }
  }, [activeCursors, activeTypers]);

  const attachRemoteCursorMarker = useCallback((editor) => {
    if (!editor) return;
    const session = editor.getSession();

    if (markerIdRef.current !== null) {
      session.removeMarker(markerIdRef.current);
      markerIdRef.current = null;
    }

    const customMarker = {
      update(html, markerLayer, _session, config) {
        const list = cursorsRef.current || [];
        if (!list.length) return;

        const maxRow = Math.max(0, _session.getLength() - 1);

        list.forEach((cursor) => {
          const rawRow = Math.max(0, (Number(cursor.row) || 1) - 1);
          const row = Math.min(rawRow, maxRow);
          const lineLen = _session.getLine(row)?.length || 0;
          const col = Math.min(Math.max(0, (Number(cursor.column) || 1) - 1), lineLen);
          const color = cursor.color || '#6366f1';
          const safeName = escapeHtml(cursor.username);
          const isTyping = typingSetRef.current.has(cursor.username);

          // Optional remote text selection highlight
          const sel = cursor.selection;
          if (
            sel &&
            (sel.startRow !== sel.endRow || sel.startColumn !== sel.endColumn)
          ) {
            const sRow = Math.min(Math.max(0, sel.startRow - 1), maxRow);
            const eRow = Math.min(Math.max(0, sel.endRow - 1), maxRow);
            const sCol = Math.max(0, sel.startColumn - 1);
            const eCol = Math.max(0, sel.endColumn - 1);

            for (let r = sRow; r <= eRow; r += 1) {
              const rLen = _session.getLine(r)?.length || 0;
              const startC = r === sRow ? Math.min(sCol, rLen) : 0;
              const endC = r === eRow ? Math.min(eCol, rLen) : rLen;
              const startPx = markerLayer.$getScreenLeft({ row: r, column: startC }, config);
              const topPx = (r - config.firstRow) * config.lineHeight;
              const widthPx = Math.max(
                4,
                (endC - startC) * config.characterWidth
              );
              if (r >= config.firstRow && r <= config.lastRow) {
                html.push(
                  `<div class="remote-selection" style="top:${topPx}px;left:${startPx}px;width:${widthPx}px;height:${config.lineHeight}px;background:${hexToRgba(color, 0.24)};"></div>`
                );
              }
            }
          }

          // Convert document row/col to screen coordinates
          const screenPos = _session.documentToScreenPosition(row, col);
          if (screenPos.row < config.firstRow - 1 || screenPos.row > config.lastRow + 1) {
            return;
          }

          const top = (screenPos.row - config.firstRow) * config.lineHeight;
          const left = markerLayer.$getScreenLeft(screenPos, config);
          const height = config.lineHeight;

          // If cursor is on very first visible row, place label neatly inside/below top edge so it's never clipped
          const labelBelow = screenPos.row === config.firstRow && top < 18;
          const labelClass = labelBelow ? 'remote-cursor-label below' : 'remote-cursor-label above';
          const typingDot = isTyping
            ? `<span class="remote-cursor-typing">...</span>`
            : '';

          html.push(
            `<div class="remote-cursor-wrapper" style="top:${top}px;left:${left}px;height:${height}px;">` +
              `<div class="remote-cursor-caret" style="background:${color};height:${height}px;box-shadow:0 0 8px ${hexToRgba(color, 0.65)};"></div>` +
              `<div class="${labelClass}" style="background:${color};">${safeName}${typingDot}</div>` +
            `</div>`
          );
        });
      },
    };

    markerIdRef.current = session.addDynamicMarker(customMarker, true);
  }, []);

  // Re-attach dynamic marker when switching files (new session)
  useEffect(() => {
    const editor = editorRef.current?.editor;
    if (editor) {
      attachRemoteCursorMarker(editor);
      editor.renderer.updateFrontMarkers();
    }
  }, [activeFile?.fileId, attachRemoteCursorMarker]);

  const emitSelectionAndCursor = (selection) => {
    const pos = selection.getCursor();
    const range = selection.getRange();
    const hasSelection =
      range.start.row !== range.end.row || range.start.column !== range.end.column;

    onCursorMove?.(
      pos.row + 1,
      pos.column + 1,
      hasSelection
        ? {
            startRow: range.start.row + 1,
            startColumn: range.start.column + 1,
            endRow: range.end.row + 1,
            endColumn: range.end.column + 1,
          }
        : null
    );
  };

  return (
    <div className="editor-pane">
      <div className="editor-topbar">
        <div className="editor-tabs">
          {files.map((file) => {
            const lang = getLanguageInfo(file.language);
            return (
              <button
                key={file.fileId}
                className={`editor-tab ${file.fileId === activeFile?.fileId ? 'active' : ''}`}
                onClick={() => onSelectFile(file.fileId)}
              >
                <span style={{ color: lang.color, fontWeight: 700, fontSize: 10 }} className="mono">
                  {lang.badge}
                </span>
                <span>{file.name}</span>
              </button>
            );
          })}
        </div>

        <div className="editor-controls">
          <select
            className="select editor-mini-select"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            title="Syntax language"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>

          <select
            className="select editor-mini-select hide-md"
            value={editorTheme}
            onChange={(e) => onEditorThemeChange(e.target.value)}
            title="Editor color theme"
          >
            {EDITOR_THEMES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>

          <div className="font-size-control hide-sm" title="Editor font size">
            <button onClick={() => onFontSizeChange(Math.max(11, fontSize - 1))}>-</button>
            <span>{fontSize}</span>
            <button onClick={() => onFontSizeChange(Math.min(24, fontSize + 1))}>+</button>
          </div>

          <button
            className={`btn btn-sm hide-md ${wordWrap ? 'btn-secondary' : 'btn-ghost'}`}
            onClick={onToggleWordWrap}
            title="Toggle word wrap"
          >
            Wrap
          </button>
        </div>
      </div>

      <div className="editor-canvas">
        <AceEditor
          ref={editorRef}
          mode={aceMode}
          theme={editorTheme}
          value={code}
          onLoad={(editor) => {
            attachRemoteCursorMarker(editor);
          }}
          onChange={onCodeChange}
          onCursorChange={(selection) => emitSelectionAndCursor(selection)}
          onSelectionChange={(selection) => emitSelectionAndCursor(selection)}
          name="cocoed-ace-editor"
          width="100%"
          height="100%"
          fontSize={fontSize}
          wrapEnabled={wordWrap}
          showPrintMargin={false}
          showGutter={true}
          highlightActiveLine={true}
          editorProps={{ $blockScrolling: true }}
          setOptions={{
            useWorker: false,
            enableBasicAutocompletion: true,
            enableLiveAutocompletion: true,
            enableSnippets: false,
            showLineNumbers: true,
            tabSize: 2,
            fontFamily: 'var(--font-mono)',
          }}
          commands={[
            {
              name: 'runCode',
              bindKey: { win: 'Ctrl-Enter', mac: 'Command-Enter' },
              exec: () => onRunShortcut?.(),
            },
            {
              name: 'saveSnapshot',
              bindKey: { win: 'Ctrl-S', mac: 'Command-S' },
              exec: () => onSnapshotShortcut?.(),
            },
          ]}
        />
      </div>

      <div className="editor-statusbar">
        <div className="statusbar-group">
          <span>{getLanguageInfo(language).label}</span>
          <span>Ln {cursorPos.row}, Col {cursorPos.column}</span>
          <span className="hide-sm">{lineCount} lines · {code.length} chars</span>
        </div>

        <div className="statusbar-group">
          {activeTypers.length > 0 && (
            <span className="typing-pill">
              <span
                className="status-dot connecting"
                style={{ background: activeTypers[0].color || 'var(--accent)' }}
              />
              {activeTypers.map((t) => t.username).join(', ')} editing...
            </span>
          )}
          {activeCursors.slice(0, 3).map((c) => (
            <span key={c.username} style={{ color: c.color, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: c.color,
                  display: 'inline-block',
                }}
              />
              {c.username} {c.row}:{c.column}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
