import React, { useState, useRef, useEffect } from 'react';
import { CheckIcon, CodeSnippetIcon, CopyIcon, SendIcon } from '../common/Icons';

function formatTime(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ChatPanel({
  messages,
  currentUsername,
  activeFile,
  onSendMessage,
  onTyping,
  typingUsers,
}) {
  const [text, setText] = useState('');
  const [snippetMode, setSnippetMode] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const bottomRef = useRef(null);
  const typingTimerRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const emitTyping = (value) => {
    onTyping?.(Boolean(value.trim()));
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (value.trim()) {
      typingTimerRef.current = setTimeout(() => onTyping?.(false), 1800);
    }
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    const content = text.trim();
    if (!content) return;
    onSendMessage({
      content,
      type: snippetMode ? 'code' : 'text',
      language: snippetMode ? activeFile?.language || 'javascript' : '',
    });
    setText('');
    setSnippetMode(false);
    onTyping?.(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !snippetMode) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleInsertCurrentFile = () => {
    if (!activeFile?.content) return;
    setSnippetMode(true);
    setText(activeFile.content.slice(0, 3500));
  };

  const copySnippet = async (content, idx) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // ignore
    }
  };

  const chatTypers = typingUsers.filter((t) => t.target === 'chat');

  return (
    <div className="chat-panel">
      <div className="chat-messages">
        {messages.map((msg, idx) => {
          const key = msg._id || `${msg.timestamp || ''}-${idx}`;
          if (msg.type === 'system' || msg.sender === 'System') {
            return (
              <div key={key} className="chat-system">
                {msg.content}
              </div>
            );
          }

          const isOwn = msg.sender === currentUsername;
          return (
            <div key={key} className={`chat-msg ${isOwn ? 'own' : ''}`}>
              <div className="chat-msg-meta">
                {!isOwn && (
                  <span
                    className="chat-msg-sender"
                    style={{ color: msg.senderColor || 'var(--accent)' }}
                  >
                    {msg.sender}
                  </span>
                )}
                <span>{formatTime(msg.timestamp)}</span>
              </div>

              {msg.type === 'code' ? (
                <div className="chat-bubble" style={{ maxWidth: '100%', width: '100%' }}>
                  <div className="chat-code-header">
                    <span>{msg.language || 'code'}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon-sm"
                      style={{ width: 20, height: 20 }}
                      onClick={() => copySnippet(msg.content, idx)}
                      title="Copy snippet"
                    >
                      {copiedIdx === idx ? <CheckIcon size={11} /> : <CopyIcon size={11} />}
                    </button>
                  </div>
                  <pre className="chat-code-block">{msg.content}</pre>
                </div>
              ) : (
                <div className="chat-bubble">{msg.content}</div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {chatTypers.length > 0 && (
        <div className="chat-typing">
          {chatTypers.map((t) => t.username).join(', ')} {chatTypers.length === 1 ? 'is' : 'are'} typing...
        </div>
      )}

      <form className="chat-composer" onSubmit={handleSubmit}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            className={`btn btn-sm ${snippetMode ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setSnippetMode((v) => !v)}
            style={{ padding: '3px 8px', fontSize: 11 }}
          >
            <CodeSnippetIcon size={12} />
            {snippetMode ? 'Code mode ON' : 'Code snippet'}
          </button>

          {activeFile && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '3px 8px', fontSize: 11 }}
              onClick={handleInsertCurrentFile}
              title="Share active file contents in chat"
            >
              Share {activeFile.name}
            </button>
          )}
        </div>

        <div className="chat-input-row">
          <textarea
            className={`textarea chat-textarea ${snippetMode ? 'mono' : ''}`}
            rows={snippetMode ? 3 : 1}
            placeholder={
              snippetMode
                ? 'Paste code snippet (click send)...'
                : 'Message room (Enter to send)...'
            }
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              emitTyping(e.target.value);
            }}
            onKeyDown={handleKeyDown}
          />
          <button
            type="submit"
            className="btn btn-primary btn-icon"
            style={{ width: 36, height: 36, flexShrink: 0 }}
            disabled={!text.trim()}
            title="Send message"
          >
            <SendIcon size={15} />
          </button>
        </div>
      </form>
    </div>
  );
}
