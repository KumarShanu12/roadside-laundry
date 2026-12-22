import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, X, Send, Sparkles, ExternalLink, RotateCcw } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const WHATSAPP_NUMBER_RAW = '917541874701';
const WHATSAPP_DISPLAY = '+91 7541874701';
const buildWaHref = (text) =>
  `https://wa.me/${WHATSAPP_NUMBER_RAW}?text=${encodeURIComponent(
    text || 'Hi Roadside Laundry! I need help with my laundry order.'
  )}`;

const getSessionId = (userId) => {
  if (userId) return `user_${userId}`;
  let anon = localStorage.getItem('roadside_chat_session');
  if (!anon) {
    anon = `guest_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('roadside_chat_session', anon);
  }
  return anon;
};

const WELCOME_MESSAGE = {
  id: 'welcome',
  sender: 'bot',
  text: `Hi! I'm connected live to **Roadside Laundry's MongoDB** data ✨\nAsk me:\n• *"5 kg wash and 2 shirts with express"*\n• *"Check my order"* or *"All my orders"*\n• *"My rewards & preferences"*\n• *"Active offers"*`,
  whatsappUrl: buildWaHref('Hi Roadside Laundry! I have a quick question.'),
};

function FormatText({ text }) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <span className="whitespace-pre-line">
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className="font-bold">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('*') && part.endsWith('*')) {
          return (
            <em key={i} className="italic opacity-90">
              {part.slice(1, -1)}
            </em>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

export default function ChatWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [engineLabel, setEngineLabel] = useState('atlas-smart-engine');
  const [quickReplies, setQuickReplies] = useState([
    '5 kg wash and 2 shirts',
    'Check my order',
    'My rewards',
    'Active offers',
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);
  const sessionId = getSessionId(user?._id);

  // Restore saved chat history from MongoDB Atlas
  useEffect(() => {
    api
      .get(`/chat/history?sessionId=${encodeURIComponent(sessionId)}`)
      .then(({ data }) => {
        if (data.engine) setEngineLabel(data.engine);
        if (Array.isArray(data.messages) && data.messages.length > 0) {
          setMessages([WELCOME_MESSAGE, ...data.messages]);
        } else {
          setMessages([WELCOME_MESSAGE]);
        }
      })
      .catch(() => {});
  }, [sessionId]);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, sending]);

  const sendMessage = async (textOverride) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    setInput('');
    const userMsg = { id: `u_${Date.now()}`, sender: 'user', text: content };
    const nextHistory = [...messages.filter((m) => m.id !== 'welcome'), userMsg];
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const { data } = await api.post('/chat', {
        message: content,
        sessionId,
        history: nextHistory.slice(-10).map((m) => ({ sender: m.sender, text: m.text })),
      });
      if (data.engine) setEngineLabel(data.engine);
      setMessages((prev) => [
        ...prev,
        {
          id: data.id || `b_${Date.now()}`,
          sender: 'bot',
          text: data.reply,
          whatsappUrl: data.whatsappUrl,
        },
      ]);
      if (Array.isArray(data.quickReplies) && data.quickReplies.length > 0) {
        setQuickReplies(data.quickReplies);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b_err_${Date.now()}`,
          sender: 'bot',
          text: `I couldn't reach our server — tap below to message **WhatsApp (${WHATSAPP_DISPLAY})**!`,
          whatsappUrl: buildWaHref(`Hi Roadside Laundry! ${content}`),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleReset = async () => {
    await api.delete(`/chat/history?sessionId=${encodeURIComponent(sessionId)}`).catch(() => {});
    setMessages([WELCOME_MESSAGE]);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            transition={{ duration: 0.2 }}
            className="w-[calc(100vw-2.5rem)] sm:w-[375px] h-[520px] max-h-[78vh] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-cyan-700 via-teal-600 to-emerald-600 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm truncate">Roadside Assistant</div>
                  <div className="text-[11px] text-emerald-100 flex items-center gap-1.5 truncate">
                    <span className="w-2 h-2 rounded-full bg-emerald-300 shrink-0" />
                    {engineLabel.startsWith('gemini') || engineLabel.startsWith('openai')
                      ? `AI • ${engineLabel}`
                      : 'Live MongoDB + Quote Engine'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={handleReset}
                  title="Clear chat history"
                  className="w-8 h-8 rounded-xl hover:bg-white/15 flex items-center justify-center transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="w-8 h-8 rounded-xl hover:bg-white/15 flex items-center justify-center transition cursor-pointer"
                  aria-label="Close chat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/50">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[87%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm ${
                      m.sender === 'user'
                        ? 'bg-cyan-600 text-white rounded-br-md'
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-bl-md'
                    }`}
                  >
                    <FormatText text={m.text} />
                  </div>
                  {m.sender === 'bot' && m.whatsappUrl && (
                    <a
                      href={m.whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white text-[11px] font-bold shadow-sm active:scale-95 transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Open WhatsApp ({WHATSAPP_DISPLAY})
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}

              {sending && (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <span className="w-2 h-2 rounded-full bg-cyan-500 animate-bounce" />
                  <span className="w-2 h-2 rounded-full bg-cyan-500 animate-bounce [animation-delay:0.12s]" />
                  <span className="w-2 h-2 rounded-full bg-cyan-500 animate-bounce [animation-delay:0.24s]" />
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick reply chips */}
            <div className="px-3 pt-2 pb-1.5 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
              {quickReplies.map((qr) => (
                <button
                  key={qr}
                  type="button"
                  onClick={() => sendMessage(qr)}
                  className="px-3 py-1 rounded-full text-[11px] font-semibold bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200/80 dark:border-cyan-500/30 hover:bg-cyan-100 whitespace-nowrap active:scale-95 transition cursor-pointer"
                >
                  {qr}
                </button>
              ))}
            </div>

            {/* Input bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="p-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2"
            >
              <input
                type="text"
                placeholder="Ask prices, quotes, or order #..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
              <button
                type="submit"
                disabled={!input.trim() || sending}
                className="w-9 h-9 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white flex items-center justify-center disabled:opacity-45 active:scale-95 transition cursor-pointer shrink-0"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Toggle Button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="group relative inline-flex items-center gap-2.5 pl-4 pr-4 py-3 rounded-full bg-gradient-to-r from-[#25D366] via-emerald-600 to-teal-600 text-white font-bold text-sm shadow-xl shadow-emerald-700/30 hover:shadow-2xl hover:brightness-105 active:scale-95 transition-all cursor-pointer"
        aria-label="Open Roadside Laundry Chat"
      >
        {open ? (
          <X className="w-5 h-5" />
        ) : (
          <>
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
            </span>
            <MessageCircle className="w-5 h-5" />
            <span className="hidden sm:inline">Chat &amp; WhatsApp</span>
          </>
        )}
      </button>
    </div>
  );
}
