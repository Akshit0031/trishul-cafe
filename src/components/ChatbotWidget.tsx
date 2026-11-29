import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CreditCard,
  ListChecks,
  MessageCircle,
  Plus,
  RotateCcw,
  Send,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { CafeConfig, CategoryInfo, CustomerOrderReference, MenuItem } from '../shared/types';
import { generateRuleBasedReply, type AssistantAction } from '../utils/cafeAssistantEngine';
import { formatInr } from '../utils/assets';
import { TrishulLeafEmblem } from './BotanicalMotifs';
import type { DetailedCartItem } from './CartDrawer';
import type { ActivePage } from './Navbar';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedAction?: AssistantAction;
  recommendedItemIds?: string[];
}

interface ChatbotWidgetProps {
  menuItems: MenuItem[];
  categories: CategoryInfo[];
  config: CafeConfig;
  cartItems: DetailedCartItem[];
  cartCount: number;
  cartSubtotalInr: number;
  latestOrderRef?: CustomerOrderReference | null;
  activePage: ActivePage;
  onNavigate: (page: ActivePage, sectionId?: string) => void;
  onOpenCart: () => void;
  onOpenCheckout: () => void;
  onAddItem: (item: MenuItem) => void;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome-1',
  role: 'assistant',
  text: 'Hello! Welcome to Trishul Cafe 🌿\nI am your rule-based Cafe Assistant (not a generative AI). Ask me about our live menu, ₹ prices, budget picks, cart, checkout, or orders in English or हिंदी!',
};

const QUICK_REPLIES = [
  { id: 'explore_menu', label: 'Explore Menu' },
  { id: 'recommend_food', label: 'Recommend Food' },
  { id: 'under_200', label: 'Best Under ₹200' },
  { id: 'my_order', label: 'My Order' },
  { id: 'help', label: 'Help' },
] as const;

export function ChatbotWidget({
  menuItems,
  categories,
  config,
  cartItems,
  cartCount,
  cartSubtotalInr,
  latestOrderRef,
  activePage,
  onNavigate,
  onOpenCart,
  onOpenCheckout,
  onAddItem,
}: ChatbotWidgetProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState('');

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const menuLookup = useMemo(() => {
    const map = new Map<string, MenuItem>();
    for (const item of menuItems) {
      map.set(item.id, item);
    }
    return map;
  }, [menuItems]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 180);
    }
  }, [open]);

  const processUserMessage = (userText: string) => {
    const trimmed = userText.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const reply = generateRuleBasedReply(trimmed, {
      menuItems,
      categories,
      config,
      cartItems,
      cartCount,
      cartSubtotalInr,
      latestOrderRef,
    });

    const botMsg: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      text: reply.text,
      suggestedAction: reply.suggestedAction,
      recommendedItemIds: reply.recommendedItemIds,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInputText('');
  };

  const handleQuickReply = (id: (typeof QUICK_REPLIES)[number]['id']) => {
    if (id === 'explore_menu') {
      onNavigate('menu');
      processUserMessage('Show menu');
      return;
    }

    if (id === 'my_order') {
      onNavigate('track');
      processUserMessage('My Order');
      return;
    }

    if (id === 'recommend_food') {
      processUserMessage('Recommend popular food');
      return;
    }

    if (id === 'under_200') {
      processUserMessage('What is the best food under ₹200?');
      return;
    }

    if (id === 'help') {
      processUserMessage('Help: how does this rule-based assistant work?');
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    processUserMessage(inputText);
  };

  const handleResetChat = () => {
    setMessages([WELCOME_MESSAGE]);
  };

  const renderActionChip = (action?: AssistantAction) => {
    if (!action || action === 'none') return null;

    if (action === 'open_menu') {
      return (
        <button
          type="button"
          onClick={() => onNavigate('menu')}
          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-xs font-semibold hover:bg-[#182A21] transition-colors cursor-pointer"
        >
          <UtensilsCrossed className="w-3.5 h-3.5 text-[#C4A46B]" aria-hidden="true" />
          <span>Explore Food Menu</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </button>
      );
    }

    if (action === 'open_checkout') {
      return (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9DFC9] text-[#243D30] border border-[#243D30]/15 text-xs font-semibold hover:bg-[#E9DFC9]/80 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#243D30]" aria-hidden="true" />
            <span>Open Cart ({cartCount})</span>
          </button>
          <button
            type="button"
            onClick={onOpenCheckout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-xs font-semibold hover:bg-[#182A21] transition-colors cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5 text-[#C4A46B]" aria-hidden="true" />
            <span>Proceed to Checkout</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      );
    }

    if (action === 'open_cart') {
      return (
        <button
          type="button"
          onClick={onOpenCart}
          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-xs font-semibold hover:bg-[#182A21] transition-colors cursor-pointer"
        >
          <ShoppingBag className="w-3.5 h-3.5 text-[#C4A46B]" aria-hidden="true" />
          <span>Open Shopping Cart ({cartCount})</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </button>
      );
    }

    if (action === 'open_track') {
      return (
        <button
          type="button"
          onClick={() => onNavigate('track')}
          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9DFC9] text-[#243D30] border border-[#243D30]/15 text-xs font-semibold hover:bg-[#E9DFC9]/80 transition-colors cursor-pointer"
        >
          <span>View My Order Tracker</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </button>
      );
    }

    return null;
  };

  const hasMobileStickyCart = cartCount > 0 && activePage !== 'staff';

  return (
    <>
      {/* Floating Chatbot Launcher Button */}
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.85, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 16 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.2 }}
            onClick={() => setOpen(true)}
            aria-label="Open Trishul Cafe Rule-Based Assistant"
            className={`fixed right-4 sm:right-6 z-40 no-print inline-flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-full bg-[#243D30] text-[#F8F5EC] border border-[#C4A46B]/60 shadow-xl hover:bg-[#182A21] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C4A46B] ${
              hasMobileStickyCart ? 'bottom-20 md:bottom-6' : 'bottom-5 sm:bottom-6'
            }`}
          >
            <span className="relative flex items-center justify-center w-8 h-8 rounded-full bg-[#C4A46B]/20 text-[#C4A46B]">
              <MessageCircle className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <span className="text-xs sm:text-sm font-semibold tracking-wide whitespace-nowrap">
              Cafe Assistant
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Floating Chat Window */}
      <AnimatePresence>
        {open && (
          <motion.section
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Trishul Cafe Rule-Based Assistant"
            role="dialog"
            className="fixed right-4 sm:right-6 bottom-4 sm:bottom-6 z-50 w-[calc(100vw-2rem)] sm:w-[400px] h-[min(78vh,580px)] rounded-2xl bg-[#F8F5EC] text-[#243D30] border border-[#243D30]/20 shadow-2xl flex flex-col overflow-hidden no-print"
          >
            {/* Header */}
            <header className="px-4 py-3.5 bg-[#243D30] text-[#F8F5EC] border-b border-[#C4A46B]/30 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#C4A46B]/15 border border-[#C4A46B]/45 flex items-center justify-center shrink-0">
                  <TrishulLeafEmblem className="w-5 h-5 text-[#C4A46B]" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-semibold leading-tight truncate">
                    Trishul Cafe Assistant
                  </h2>
                  <p className="text-[11px] text-[#A3B18A] flex items-center gap-1 truncate">
                    <ListChecks className="w-3 h-3 text-[#C4A46B] shrink-0" aria-hidden="true" />
                    <span>Rule-Based Guide (Non-AI) · EN / हिंदी</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleResetChat}
                  aria-label="Reset conversation"
                  title="New chat"
                  className="p-2 rounded-lg text-[#E9DFC9] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close chat window"
                  className="p-2 rounded-lg text-[#E9DFC9] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
            </header>

            {/* Quick Navigation & Cart Strip */}
            <div className="px-3.5 py-2 bg-[#E9DFC9]/65 border-b border-[#243D30]/10 flex items-center justify-between gap-2 text-[11px] shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                className="font-semibold text-[#243D30] hover:underline cursor-pointer"
              >
                Browse Menu →
              </button>
              <button
                type="button"
                onClick={onOpenCart}
                className="inline-flex items-center gap-1 font-semibold text-[#243D30] hover:underline cursor-pointer"
              >
                <ShoppingBag className="w-3 h-3" aria-hidden="true" />
                <span>
                  Cart ({cartCount}){cartSubtotalInr > 0 ? ` · ${formatInr(cartSubtotalInr)}` : ''}
                </span>
              </button>
            </div>

            {/* Messages Thread */}
            <div
              ref={listRef}
              className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#F8F5EC]"
            >
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const matchedItems = (msg.recommendedItemIds ?? [])
                  .map((id) => menuLookup.get(id))
                  .filter((item): item is MenuItem => Boolean(item && item.isAvailable));

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                        isUser
                          ? 'bg-[#243D30] text-[#F8F5EC] rounded-br-sm'
                          : 'bg-white text-[#243D30] border border-[#243D30]/12 rounded-bl-sm shadow-2xs'
                      }`}
                    >
                      {msg.text}
                    </div>

                    {/* Recommended Menu Item Cards */}
                    {!isUser && matchedItems.length > 0 && (
                      <div className="mt-2 w-[92%] space-y-1.5">
                        {matchedItems.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-white border border-[#243D30]/12 shadow-2xs"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#243D30] truncate">
                                {item.name}
                              </div>
                              <div className="text-[11px] font-mono font-medium text-[#765C48] tabular-nums">
                                {formatInr(item.priceInr)} · {item.isVeg ? 'Veg' : 'Non-Veg'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onAddItem(item)}
                              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-[11px] font-semibold hover:bg-[#182A21] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                              <span>Add</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Action Button */}
                    {!isUser && renderActionChip(msg.suggestedAction)}
                  </motion.div>
                );
              })}
            </div>

            {/* Quick Reply Chips */}
            <div className="px-3.5 py-2 bg-[#E9DFC9]/45 border-t border-[#243D30]/10 flex flex-wrap gap-1.5 shrink-0">
              {QUICK_REPLIES.map((qr) => (
                <button
                  key={qr.id}
                  type="button"
                  onClick={() => handleQuickReply(qr.id)}
                  className="px-2.5 py-1 rounded-full bg-white border border-[#243D30]/18 text-xs font-medium text-[#243D30] hover:bg-[#243D30] hover:text-[#F8F5EC] transition-colors cursor-pointer"
                >
                  {qr.label}
                </button>
              ))}
            </div>

            {/* Message Input */}
            <form
              onSubmit={handleFormSubmit}
              className="p-3 bg-white border-t border-[#243D30]/12 flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                maxLength={500}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask menu, ₹ budget, or हिंदी में पूछें..."
                aria-label="Ask Trishul Cafe Rule-Based Assistant"
                className="flex-1 min-w-0 rounded-xl bg-[#F8F5EC]/80 border border-[#243D30]/18 px-3.5 py-2.5 text-sm text-[#243D30] placeholder:text-[#765C48]/75 focus:outline-none focus:border-[#243D30]"
              />
              <button
                type="submit"
                disabled={!inputText.trim()}
                aria-label="Send message"
                className="w-10 h-10 rounded-xl bg-[#243D30] text-[#F8F5EC] flex items-center justify-center hover:bg-[#182A21] disabled:opacity-45 transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
