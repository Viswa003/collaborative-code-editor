import React, { useRef, useEffect, useCallback, useState, useMemo } from 'react';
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

function hexToRgba(hex = '#6366f1', alpha = 0.22) {
  const clean = String(hex).replace('#', '');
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
  const canvasRef = useRef(null);
  const editorRef = useRef(null);
  const [editorReady, setEditorReady] = useState(false);
  const [overlayItems, setOverlayItems] = useState([]);
  const [gutterWidth, setGutterWidth] = useState(44);

  const language = activeFile?.language || 'javascript';
  const aceMode = ACE_MODE_ALIASES[language] || language;
  const code = activeFile?.content ?? '';

  const lineCount = code.split('\n').length;
  const activeTypers = useMemo(
    () => typingUsers.filter((t) => t.target === 'editor'),
    [typingUsers]
  );
  const typingUsernames = useMemo(
    () => new Set(activeTypers.map((t) => t.username)),
    [activeTypers]
  );
  const activeCursors = useMemo(
    () =>
      Object.values(remoteCursors || {}).filter(
        (c) => c.fileId === activeFile?.fileId
      ),
    [remoteCursors, activeFile?.fileId]
  );

  // Compute screen-space coordinates for remote cursors, selections, line highlights & inline line tags
  const recomputeOverlay = useCallback(() => {
    const editor = editorRef.current?.editor;
    const container = canvasRef.current;
    if (!editor || !container) return;

    const renderer = editor.renderer;
    const session = editor.getSession();
    if (!renderer || !session) return;

    const containerRect = container.getBoundingClientRect();
    const layerConfig = renderer.layerConfig;
    const lineHeight = layerConfig.lineHeight || Math.round(fontSize * 1.5);
    const charWidth = layerConfig.characterWidth || fontSize * 0.6;
    const maxRow = Math.max(0, session.getLength() - 1);
    const currentGutterWidth = renderer.$gutterLayer?.gutterWidth || 44;
    setGutterWidth(currentGutterWidth);

    const items = [];

    // Group usernames by line so inline end-of-line tags never overlap on the same line
    const usersByRow = new Map();

    activeCursors.forEach((cursor) => {
      const docRow = Math.min(Math.max(0, (Number(cursor.row) || 1) - 1), maxRow);
      const lineText = session.getLine(docRow) || '';
      const docCol = Math.min(
        Math.max(0, (Number(cursor.column) || 1) - 1),
        lineText.length
      );
      const color = cursor.color || '#6366f1';
      const isTyping = typingUsernames.has(cursor.username);

      const coords = renderer.textToScreenCoordinates(docRow, docCol);
      const endCoords = renderer.textToScreenCoordinates(docRow, lineText.length);
      const top = coords.pageY - containerRect.top;
      const left = coords.pageX - containerRect.left;
      const lineEndLeft = endCoords.pageX - containerRect.left;

      const visible =
        top + lineHeight >= -24 && top <= containerRect.height + 24;

      if (!visible) return;

      // Compute selection rectangles if teammate is selecting text
      const selections = [];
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
          const rText = session.getLine(r) || '';
          const cStart = r === sRow ? Math.min(sCol, rText.length) : 0;
          const cEnd = r === eRow ? Math.min(eCol, rText.length) : rText.length;
          const pStart = renderer.textToScreenCoordinates(r, cStart);
          const pEnd = renderer.textToScreenCoordinates(r, cEnd);
          const selTop = pStart.pageY - containerRect.top;
          if (selTop + lineHeight < 0 || selTop > containerRect.height) continue;
          const selLeft = pStart.pageX - containerRect.left;
          const selWidth = Math.max(
            charWidth * 0.6,
            pEnd.pageX - pStart.pageX
          );
          selections.push({
            key: `${cursor.username}-sel-${r}`,
            top: selTop,
            left: selLeft,
            width: selWidth,
            height: lineHeight,
          });
        }
      }

      const existingOnRow = usersByRow.get(docRow) || [];
      existingOnRow.push({ username: cursor.username, color, isTyping });
      usersByRow.set(docRow, existingOnRow);

      items.push({
        username: cursor.username,
        color,
        isTyping,
        docRow,
        docCol,
        top,
        left,
        lineHeight,
        lineEndLeft,
        labelBelow: top < 22,
        selections,
        showInlineTag: false,
        inlineUsers: [],
      });
    });

    // Mark the first item on each line to render the combined inline end-of-line tag
    const seenRows = new Set();
    items.forEach((item) => {
      if (!seenRows.has(item.docRow)) {
        seenRows.add(item.docRow);
        item.showInlineTag = true;
        item.inlineUsers = usersByRow.get(item.docRow) || [];
      }
    });

    setOverlayItems(items);
  }, [activeCursors, typingUsernames, fontSize]);

  // Keep overlay synced on data updates
  useEffect(() => {
    const raf = requestAnimationFrame(recomputeOverlay);
    return () => cancelAnimationFrame(raf);
  }, [recomputeOverlay, code, wordWrap, activeFile?.fileId, editorReady]);

  // Keep overlay synced on scroll, resize, and Ace re-renders
  const bindEditorEvents = useCallback(
    (editor) => {
      if (!editor) return;
      const sync = () => requestAnimationFrame(recomputeOverlay);
      editor.renderer.on('afterRender', sync);
      editor.getSession().on('changeScrollTop', sync);
      editor.getSession().on('changeScrollLeft', sync);
      window.addEventListener('resize', sync);
      return () => {
        editor.renderer.off('afterRender', sync);
        editor.getSession().off('changeScrollTop', sync);
        editor.getSession().off('changeScrollLeft', sync);
        window.removeEventListener('resize', sync);
      };
    },
    [recomputeOverlay]
  );

  useEffect(() => {
    const editor = editorRef.current?.editor;
    if (!editor || !editorReady) return undefined;
    return bindEditorEvents(editor);
  }, [activeFile?.fileId, editorReady, bindEditorEvents]);

  const emitSelectionAndCursor = (selection) => {
    if (!selection) return;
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

  const handleAceChange = (newValue) => {
    const editor = editorRef.current?.editor;
    const pos = editor?.getCursorPosition();
    const cursor = pos ? { row: pos.row + 1, column: pos.column + 1 } : null;
    onCodeChange?.(newValue, cursor);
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

      <div className="editor-canvas" ref={canvasRef}>
        <AceEditor
          ref={editorRef}
          mode={aceMode}
          theme={editorTheme}
          value={code}
          onLoad={() => {
            setEditorReady(true);
            requestAnimationFrame(recomputeOverlay);
          }}
          onChange={handleAceChange}
          onCursorChange={(selection) => emitSelectionAndCursor(selection)}
          onSelectionChange={(selection) => emitSelectionAndCursor(selection)}
          name="coled-ace-editor"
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

        {/* Unclipped Remote Cursor, Line Highlight & Inline Editor Name Overlay */}
        <div className="remote-cursors-overlay" aria-hidden="true">
          {overlayItems.map((item) => (
            <React.Fragment key={item.username}>
              {/* Colored active-line tint + left gutter bar showing who is on this line */}
              <div
                className={`remote-line-highlight ${item.isTyping ? 'typing' : ''}`}
                style={{
                  top: item.top,
                  left: gutterWidth,
                  height: item.lineHeight,
                  background: hexToRgba(item.color, item.isTyping ? 0.14 : 0.08),
                  borderLeftColor: item.color,
                }}
              />

              {/* Remote selection rectangles */}
              {item.selections.map((sel) => (
                <div
                  key={sel.key}
                  className="remote-selection"
                  style={{
                    top: sel.top,
                    left: sel.left,
                    width: sel.width,
                    height: sel.height,
                    background: hexToRgba(item.color, 0.26),
                  }}
                />
              ))}

              {/* Blinking colored caret + floating name pill right above the cursor */}
              <div
                className="remote-cursor-wrapper"
                style={{
                  top: item.top,
                  left: item.left,
                  height: item.lineHeight,
                }}
              >
                <div
                  className="remote-cursor-caret"
                  style={{
                    background: item.color,
                    height: item.lineHeight,
                    boxShadow: `0 0 8px ${hexToRgba(item.color, 0.7)}`,
                  }}
                />
                <div
                  className={`remote-cursor-label ${item.labelBelow ? 'below' : 'above'}`}
                  style={{ background: item.color }}
                >
                  {item.username}
                  {item.isTyping && (
                    <span className="remote-cursor-typing"> editing...</span>
                  )}
                </div>
              </div>

              {/* Inline end-of-line pill showing who is editing this exact line */}
              {item.showInlineTag && (
                <div
                  className="remote-inline-line-tags"
                  style={{
                    top: item.top,
                    left: Math.max(gutterWidth + 12, item.lineEndLeft + 18),
                    height: item.lineHeight,
                  }}
                >
                  {item.inlineUsers.map((u) => (
                    <span
                      key={u.username}
                      className={`remote-inline-tag ${u.isTyping ? 'typing' : ''}`}
                      style={{
                        color: u.color,
                        background: hexToRgba(u.color, 0.14),
                        borderColor: hexToRgba(u.color, 0.35),
                      }}
                    >
                      <span
                        className="remote-inline-dot"
                        style={{ background: u.color }}
                      />
                      {u.isTyping ? `${u.username} editing` : u.username}
                    </span>
                  ))}
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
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
              {c.username} Ln {c.row}:{c.column}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
