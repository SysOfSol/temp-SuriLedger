import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, Send, X, Volume2, Bot } from 'lucide-react';
import { useLedger } from '@/lib/store';
import { fmtMoney } from '@/lib/i18n';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export function AIAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const { getFinancialSnapshot, settings, checkAccess } = useLedger();
  const [showUpgrade, setShowUpgrade] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.lang = 'nl-NL';
      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
      };
    }
  }, []);

  const speak = (text: string) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'nl-NL';
    window.speechSynthesis.speak(utterance);
  };

  const sendMessage = async (question: string) => {
    if (!question.trim()) return;

    const userMessage: Message = { role: 'user', content: question };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');

    try {
      const response = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userTier: settings.tier,
          financialContext: getFinancialSnapshot(),
          userQuestion: question,
        }),
      });

      const data = await response.json();
      if (data.answer) {
        const assistantMessage: Message = { role: 'assistant', content: data.answer };
        setMessages((prev) => [...prev, assistantMessage]);
        speak(data.answer);
      }
    } catch (e) {
      console.error('AI Error', e);
    }
  };

  const handleOpen = () => {
    if (checkAccess("plus")) {
      setIsOpen(true);
    } else {
      setShowUpgrade(true);
    }
  };

  return (
    <>
      <button 
        onClick={handleOpen}
        className="fixed bottom-6 right-6 p-4 bg-brand text-white rounded-full shadow-lg hover:scale-105 transition"
      >
        <Bot size={24} />
      </button>

      {/* Upgrade Modal */}
      <AnimatePresence>
        {showUpgrade && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="bg-card p-6 rounded-2xl shadow-xl max-w-sm w-full border border-border"
            >
              <h2 className="font-display font-bold text-lg">AI Financiële Assistent</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Bespaar tijd en krijg inzichten! Met SuriLedger AI kun je praten met je administratie. 
                Vraag: "Wat is mijn winst?" of "Boek 3 chocolaatjes".
              </p>
              <div className="mt-6 flex gap-3">
                <button onClick={() => setShowUpgrade(false)} className="flex-1 py-2 rounded-xl bg-secondary text-sm font-medium">Sluiten</button>
                <button onClick={() => { setShowUpgrade(false); /* redirect */ }} className="flex-1 py-2 rounded-xl bg-brand text-white text-sm font-bold">Upgraden</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-20 right-6 w-80 h-96 bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-3 border-b flex justify-between items-center bg-secondary">
              <span className="font-bold text-sm">SuriLedger Assistent</span>
              <button onClick={() => setIsOpen(false)}><X size={16} /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {messages.map((m, i) => (
                <div key={i} className={`text-xs p-2 rounded-lg ${m.role === 'user' ? 'bg-brand/10 ml-auto' : 'bg-secondary'}`}>
                  {m.content}
                </div>
              ))}
            </div>

            <div className="p-3 flex gap-2 border-t">
              <button 
                onClick={() => { setIsListening(true); recognitionRef.current?.start(); }}
                className={`p-2 rounded-lg ${isListening ? 'bg-red-500 text-white' : 'bg-secondary'}`}
              >
                <Mic size={16} />
              </button>
              <input 
                value={input} onChange={(e) => setInput(e.target.value)}
                className="flex-1 bg-secondary rounded-lg px-2 text-xs" placeholder="Vraag iets..."
              />
              <button onClick={() => sendMessage(input)} className="p-2 bg-brand text-white rounded-lg"><Send size={16} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

