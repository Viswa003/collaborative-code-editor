import React, { useState } from 'react';
import { GlobeIcon, PlayIcon, TerminalIcon, TrashIcon, XIcon } from '../common/Icons';

export function OutputPanel({
  mode,
  onModeChange,
  logs,
  executionTime,
  previewDoc,
  onRun,
  onClear,
  onClose,
}) {
  const [tall, setTall] = useState(false);

  return (
    <section className={`output-panel ${tall ? 'tall' : ''}`}>
      <div className="output-header">
        <div className="output-tabs">
          <button
            className={`output-tab ${mode === 'console' ? 'active' : ''}`}
            onClick={() => onModeChange('console')}
          >
            <TerminalIcon size={13} />
            Console {logs.length > 0 && `(${logs.length})`}
          </button>
          <button
            className={`output-tab ${mode === 'preview' ? 'active' : ''}`}
            onClick={() => onModeChange('preview')}
          >
            <GlobeIcon size={13} />
            Live Preview
          </button>
          {executionTime !== null && (
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 8 }} className="mono">
              {executionTime}ms
            </span>
          )}
        </div>

        <div className="panel-header-actions">
          <button className="btn btn-ghost btn-sm" onClick={onRun} title="Re-run code">
            <PlayIcon size={11} />
            Run
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setTall((t) => !t)}>
            {tall ? 'Compact' : 'Expand'}
          </button>
          <button className="btn btn-ghost btn-icon-sm" onClick={onClear} title="Clear console">
            <TrashIcon size={13} />
          </button>
          <button className="btn btn-ghost btn-icon-sm" onClick={onClose} title="Close output panel">
            <XIcon size={14} />
          </button>
        </div>
      </div>

      <div className="output-body">
        {mode === 'console' ? (
          <div className="console-logs">
            {logs.length === 0 ? (
              <div className="console-line info">
                Click Run (or press Ctrl+Enter) to execute JavaScript or preview HTML/CSS in a sandboxed iframe.
              </div>
            ) : (
              logs.map((entry, idx) => (
                <div key={idx} className={`console-line ${entry.level}`}>
                  {entry.text}
                </div>
              ))
            )}
          </div>
        ) : (
          <iframe
            className="preview-iframe"
            title="Live HTML Preview"
            sandbox="allow-scripts"
            srcDoc={previewDoc || '<p style="font-family:system-ui;padding:16px;color:#475569">Click Run to render your HTML/CSS preview.</p>'}
          />
        )}
      </div>
    </section>
  );
}
