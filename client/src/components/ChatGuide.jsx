import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Send, Compass, Sparkles } from 'lucide-react';

const SUGGESTED_CHIPS = [
  'What is the local cultural etiquette?',
  'Tell me a local folklore or legend',
  'What traditional dishes must I try?',
  'What are some respectful safety tips?'
];

export default function ChatGuide({ destination }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hello! I am your WanderSoul Cultural Guide. Ask me anything about local history, traditions, customs, or hidden gems in **${destination || 'your destination'}**.`
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (destination) {
      setMessages([
        {
          role: 'assistant',
          content: `Hello! I am your **${destination}** Cultural Guide. Ask me anything about local history, traditions, customs, or etiquette!`
        }
      ]);
    }
  }, [destination]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSendMessage = async (textToSend) => {
    if (!textToSend.trim() || isTyping) return;

    const userMessage = { role: 'user', content: textToSend };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setIsTyping(true);

    // Add placeholder assistant message
    const assistantIndex = newMessages.length;
    setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages,
          destination: destination || 'Kyoto'
        })
      });

      if (!response.ok) {
        throw new Error('API server returned an error');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let assistantResponse = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        
        // Split by lines and extract completed items
        const lines = buffer.split('\n');
        buffer = lines.pop(); 

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (trimmedLine.startsWith('data: ')) {
            const dataStr = trimmedLine.slice(6).trim();
            if (dataStr === '[DONE]') {
              break;
            }
            try {
              const dataObj = JSON.parse(dataStr);
              if (dataObj.text) {
                assistantResponse += dataObj.text;
                // Update active message in state
                setMessages(prev => {
                  const updated = [...prev];
                  updated[assistantIndex] = { role: 'assistant', content: assistantResponse };
                  return updated;
                });
              } else if (dataObj.error) {
                assistantResponse = `Error: ${dataObj.error}`;
                setMessages(prev => {
                  const updated = [...prev];
                  updated[assistantIndex] = { role: 'assistant', content: assistantResponse };
                  return updated;
                });
              }
            } catch (e) {
              // Ignore parse errors from partial JSON chunks
            }
          }
        }
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => {
        const updated = [...prev];
        updated[assistantIndex] = { 
          role: 'assistant', 
          content: 'Sorry, I encountered an issue connecting to the guide service. Please verify your connection or Gemini API settings.' 
        };
        return updated;
      });
    } finally {
      setIsTyping(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    handleSendMessage(input);
  };

  return (
    <div className="chat-guide-wrapper">
      {/* Floating Toggle Button */}
      {destination && (
        <button 
          className="btn btn-primary chat-toggle-btn"
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Toggle cultural chat assistant"
          aria-expanded={isOpen}
        >
          {isOpen ? <X size={20} /> : <MessageSquare size={20} />}
          <span>Ask Guide</span>
        </button>
      )}

      {/* Slide-in Chat Panel */}
      {isOpen && destination && (
        <div className="chat-panel slide-up">
          <div className="chat-header">
            <div className="header-info">
              <Sparkles size={18} className="sparkles-icon" />
              <h3>{destination} Guide</h3>
            </div>
            <button className="btn-close" onClick={() => setIsOpen(false)} aria-label="Close Chat">
              <X size={18} />
            </button>
          </div>

          <div className="chat-messages">
            {messages.map((msg, index) => (
              <div key={index} className={`message-bubble ${msg.role}`}>
                <div className="message-content">
                  {msg.content ? (
                    // Simple Markdown replacement for bullet points and bolding
                    msg.content.split('\n').map((line, lIdx) => {
                      let processed = line;
                      // Bold formatting
                      processed = processed.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
                      // Bullet points
                      if (processed.trim().startsWith('- ') || processed.trim().startsWith('* ')) {
                        return <li key={lIdx} dangerouslySetInnerHTML={{ __html: processed.trim().substring(2) }} style={{ marginLeft: '12px', listStyleType: 'disc' }} />;
                      }
                      return <p key={lIdx} dangerouslySetInnerHTML={{ __html: processed }} />;
                    })
                  ) : (
                    <span className="cursor-blink">▍</span>
                  )}
                </div>
              </div>
            ))}
            {isTyping && messages[messages.length - 1]?.content === '' && (
              <div className="message-bubble assistant">
                <div className="message-content typing-loader">
                  <span></span><span></span><span></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick suggestions */}
          {messages.length === 1 && (
            <div className="chat-suggestions">
              {SUGGESTED_CHIPS.map((chip, idx) => (
                <button
                  key={idx}
                  className="suggestion-chip"
                  onClick={() => handleSendMessage(chip)}
                  disabled={isTyping}
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="chat-input-form">
            <input
              type="text"
              className="input-field chat-input"
              placeholder="Ask about customs, history, food..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isTyping}
            />
            <button type="submit" className="btn btn-primary btn-send" disabled={isTyping || !input.trim()}>
              <Send size={16} />
            </button>
          </form>
        </div>
      )}

      <style>{`
        .chat-guide-wrapper {
          position: fixed;
          bottom: 24px;
          right: 24px;
          z-index: 999;
          font-family: var(--font-body);
        }
        .chat-toggle-btn {
          border-radius: 30px;
          display: flex;
          align-items: center;
          gap: 10px;
          height: 48px;
          padding: 0 20px;
          box-shadow: var(--shadow-elevated);
          z-index: 1000;
        }
        .chat-panel {
          position: absolute;
          bottom: 64px;
          right: 0;
          width: 380px;
          height: 520px;
          background-color: var(--surface-secondary);
          border: 1px solid var(--border-color);
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-elevated);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          animation: chatSlideIn 300ms var(--ease-out);
        }
        @keyframes chatSlideIn {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .chat-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 20px;
          background-color: var(--surface-tertiary);
          border-bottom: 1px solid var(--border-color);
        }
        .header-info {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .header-info h3 {
          font-family: var(--font-display);
          font-size: 1.05rem;
          font-weight: 600;
        }
        .sparkles-icon {
          color: var(--accent-primary);
        }
        .btn-close {
          background: none;
          border: none;
          color: var(--text-secondary);
          cursor: pointer;
          transition: color var(--duration-fast);
        }
        .btn-close:hover {
          color: var(--text-primary);
        }
        .chat-messages {
          flex: 1;
          padding: 20px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .message-bubble {
          display: flex;
          max-width: 85%;
          padding: 12px 16px;
          border-radius: var(--radius-md);
          font-size: 0.9rem;
          line-height: 1.5;
        }
        .message-bubble.user {
          align-self: flex-end;
          background-color: var(--surface-tertiary);
          border: 1px solid var(--border-color);
          color: var(--text-primary);
          border-bottom-right-radius: 4px;
        }
        .message-bubble.assistant {
          align-self: flex-start;
          background-color: #FFFDF5;
          border: 1px solid rgba(217, 119, 6, 0.2);
          color: var(--text-primary);
          border-bottom-left-radius: 4px;
        }
        .message-content strong {
          color: var(--accent-primary);
        }
        .message-content p {
          margin-bottom: 8px;
        }
        .message-content p:last-child {
          margin-bottom: 0;
        }
        .cursor-blink {
          animation: blink 800ms infinite step-end;
          color: var(--accent-primary);
        }
        @keyframes blink {
          50% { opacity: 0; }
        }
        .typing-loader {
          display: flex;
          align-items: center;
          gap: 4px;
          padding: 4px 0;
        }
        .typing-loader span {
          width: 6px;
          height: 6px;
          background-color: var(--text-secondary);
          border-radius: 50%;
          animation: bounce 1.4s infinite ease-in-out both;
        }
        .typing-loader span:nth-child(1) { animation-delay: -0.32s; }
        .typing-loader span:nth-child(2) { animation-delay: -0.16s; }
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0); }
          40% { transform: scale(1); }
        }
        .chat-suggestions {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          padding: 8px 20px;
          border-top: 1px solid var(--border-color);
        }
        .suggestion-chip {
          background-color: var(--surface-tertiary);
          border: 1px solid var(--border-color);
          color: var(--text-secondary);
          padding: 6px 12px;
          border-radius: 12px;
          font-size: 0.75rem;
          cursor: pointer;
          text-align: left;
          transition: all var(--duration-fast);
        }
        .suggestion-chip:hover {
          border-color: var(--accent-primary);
          color: var(--accent-primary);
          background-color: var(--surface-hover);
        }
        .chat-input-form {
          display: flex;
          padding: 16px 20px;
          gap: 10px;
          border-top: 1px solid var(--border-color);
          background-color: var(--surface-tertiary);
        }
        .chat-input {
          flex: 1;
          height: 40px;
          font-size: 0.9rem;
          padding: 0 12px;
        }
        .btn-send {
          width: 40px;
          height: 40px;
          padding: 0;
          border-radius: var(--radius-sm);
        }
        @media (max-width: 480px) {
          .chat-panel {
            position: fixed;
            top: 72px;
            bottom: 84px;
            left: 16px;
            right: 16px;
            width: auto;
            height: auto;
          }
        }
      `}</style>
    </div>
  );
}
