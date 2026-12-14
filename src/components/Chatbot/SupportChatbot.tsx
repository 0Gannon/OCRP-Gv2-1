import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  X, 
  Send, 
  Sparkles, 
  MessageSquare, 
  Minimize2, 
  Maximize2, 
  Trash2, 
  Compass, 
  User, 
  Building2, 
  ShieldCheck,
  ChevronDown
} from 'lucide-react';
import { UserProfile, Property, ChatMessage } from '../../types';

interface SupportChatbotProps {
  currentUser: UserProfile;
  currentContext: string;
  activeProperty?: Property | null;
}

export const SupportChatbot: React.FC<SupportChatbotProps> = ({
  currentUser,
  currentContext,
  activeProperty
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-init',
      role: 'assistant',
      content: `Hello ${currentUser.name}! I am your context-aware Ocean City AI Support Agent. I remember our conversation and know you are signed in as a ${currentUser.role}. How can I assist you with ${activeProperty ? activeProperty.title : 'Ocean City vacation rentals'} today?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestedActions: [
        'Best steamed crabs nearby?',
        'Can I bring a dog?',
        'How does keyless check-in work?',
        'Where do I park my boat/trailer?'
      ]
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInput('');
    setIsLoading(true);

    try {
      // Call server-side /api/chat with full multi-turn conversation memory
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newHistory.map(m => ({ role: m.role, content: m.content })),
          userRole: currentUser.role,
          currentContext,
          propertyName: activeProperty?.title
        })
      });

      if (!response.ok) {
        throw new Error('Server returned an error');
      }

      const data = await response.json();
      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        role: 'assistant',
        content: data.text || "I'm here to help with all Ocean City rental and host operations!",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err) {
      console.warn('Falling back to local multi-turn responder:', err);
      // Client-side fallback if server offline or API error
      setTimeout(() => {
        const assistantMsg: ChatMessage = {
          id: `msg-${Date.now() + 1}`,
          role: 'assistant',
          content: `Regarding your inquiry: "${text}", our Ocean City team is available 24/7 along Coastal Highway. As a reminder, check-in is 4:00 PM keyless, and all OC beaches are free without badges. You can also call dispatch directly at (410) 289-PROS!`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setMessages(prev => [...prev, assistantMsg]);
      }, 600);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = () => {
    setMessages([
      {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        content: `Conversation reset. Memory cleared. I'm ready to help you with ${currentUser.role === 'owner' ? 'your host performance and listings' : 'Ocean City vacation stays'}!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {/* Floating Toggle Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="group flex items-center space-x-2.5 px-4 py-3 rounded-full bg-sky-950 hover:bg-sky-900 text-white shadow-2xl border border-sky-800 transition-all duration-300 transform hover:scale-105 cursor-pointer"
          aria-label="Open AI Support Agent"
        >
          <div className="relative">
            <div className="w-8 h-8 rounded-full bg-[#cf7166] text-white flex items-center justify-center font-bold shadow-sm">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-sky-950 animate-pulse"></span>
          </div>
          <div className="text-left hidden sm:block">
            <span className="text-xs font-bold font-['Outfit'] block">OC Pro AI Support</span>
            <span className="text-[10px] text-sky-300 block">Context-Aware • Active</span>
          </div>
        </button>
      )}

      {/* Floating Chat Window */}
      {isOpen && (
        <div className="bg-white rounded-3xl shadow-2xl border border-sky-200 w-[92vw] sm:w-[400px] h-[550px] max-h-[85vh] flex flex-col overflow-hidden animate-fadeIn">
          
          {/* Header */}
          <div className="bg-sky-950 p-4 text-white flex items-center justify-between border-b border-sky-900">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-700 text-white flex items-center justify-center font-bold shadow-sm">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center space-x-1.5">
                  <h4 className="font-bold text-sm font-['Outfit']">OC Rental Pro Agent</h4>
                  <span className="text-[9px] font-bold uppercase tracking-wider bg-sky-900 text-sky-200 px-1.5 py-0.2 rounded border border-sky-700">
                    {currentUser.role}
                  </span>
                </div>
                <p className="text-[11px] text-sky-200/70 truncate max-w-[200px]">
                  {activeProperty ? activeProperty.title : currentContext}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-1">
              <button
                onClick={handleClearHistory}
                className="p-1.5 text-sky-300 hover:text-white rounded-lg transition"
                title="Reset Conversation Memory"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-sky-300 hover:text-white rounded-lg transition"
                title="Minimize Chat"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Context Banner */}
          <div className="bg-sky-50 px-3.5 py-1.5 border-b border-sky-100 text-[10px] text-sky-800 flex items-center justify-between">
            <span>Context Memory: <strong>{currentUser.name}</strong> ({currentUser.role})</span>
            <span className="text-sky-800 font-semibold">Gemini 3.8 Flash</span>
          </div>

          {/* Messages Log */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#f6fafd] text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[86%] rounded-2xl p-3 shadow-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-sky-800 text-white rounded-br-xs shadow-sm'
                      : 'bg-white text-slate-800 border border-sky-100 rounded-bl-xs'
                  }`}
                >
                  {m.content}
                </div>
                <span className="text-[9px] text-slate-400 mt-1 px-1">{m.timestamp}</span>

                {/* Suggested prompt chips */}
                {m.suggestedActions && m.suggestedActions.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {m.suggestedActions.map((action, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(action)}
                        className="text-[10px] bg-sky-50 hover:bg-sky-100 text-sky-900 font-semibold px-2 py-0.5 rounded-full border border-sky-200 transition cursor-pointer"
                      >
                        {action}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-sky-100 p-3 rounded-2xl rounded-bl-xs flex space-x-1 items-center shadow-xs">
                  <span className="text-[11px] text-sky-800 mr-1">Consulting Ocean City database</span>
                  <div className="w-1.5 h-1.5 rounded-full bg-sky-600 animate-bounce"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-sky-600 animate-bounce [animation-delay:0.2s]"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-sky-600 animate-bounce [animation-delay:0.4s]"></div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 bg-white border-t border-sky-100 flex items-center space-x-2"
          >
            <input
              type="text"
              placeholder={`Ask anything as ${currentUser.role}...`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 px-3.5 py-2.5 bg-sky-50/50 border border-sky-200 rounded-xl text-xs text-sky-950 focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="p-2.5 rounded-xl bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold transition disabled:opacity-40 cursor-pointer shadow-sm"
            >
              <Send className="w-4 h-4 text-white" />
            </button>
          </form>

        </div>
      )}
    </div>
  );
};
