import { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, ListTodo, AlertTriangle, TrendingUp, Loader2 } from 'lucide-react';

interface Card {
  id: string; title: string; due_date: string | null; labels: { name: string }[];
  members: { name: string }[];
}
interface List { id: string; title: string; cards: Card[]; }

interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
}

function summarizeBoard(lists: List[]): string {
  const allCards = lists.flatMap((l) => (l.cards || []).map((c) => ({ ...c, listTitle: l.title })));
  const total = allCards.length;
  const withDue = allCards.filter((c) => c.due_date).length;
  const overdue = allCards.filter((c) => c.due_date && new Date(c.due_date) < new Date()).length;
  const listsSummary = lists.map((l) => `- **${l.title}**: ${(l.cards || []).length} task(s)`).join('\n');

  return `## Board Summary\n\n**${total} total tasks** across **${lists.length} lists**.\n${withDue > 0 ? `**${withDue}** tasks have due dates.` : ''} ${overdue > 0 ? `⚠️ **${overdue} tasks are overdue!**` : 'No overdue tasks.'}\n\n### Breakdown\n${listsSummary}\n\n### Recommendations\n${overdue > 0 ? '- Prioritize overdue tasks immediately\n' : ''}${total > 0 ? `- Consider breaking down tasks if any list has >5 items\n` : ''}- Review task assignments for balance`;
}

function suggestPriorities(lists: List[]): string {
  const allCards = lists.flatMap((l) => (l.cards || []).map((c) => ({ ...c, listTitle: l.title })));
  const now = new Date();
  const urgent: string[] = [];
  const normal: string[] = [];

  for (const card of allCards) {
    if (card.due_date) {
      const due = new Date(card.due_date);
      const daysUntil = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (daysUntil < 0) urgent.push(`🔴 **${card.title}** — ${Math.abs(daysUntil)}d overdue (${card.listTitle})`);
      else if (daysUntil <= 3) urgent.push(`🟡 **${card.title}** — due in ${daysUntil}d (${card.listTitle})`);
      else normal.push(`🟢 **${card.title}** — due in ${daysUntil}d (${card.listTitle})`);
    } else {
      normal.push(`⚪ **${card.title}** — no due date (${card.listTitle})`);
    }
  }

  return `## Priority Suggestions\n\n### Urgent / Soon Due\n${urgent.length > 0 ? urgent.join('\n') : 'No urgent tasks.'}\n\n### Normal Priority\n${normal.length > 0 ? normal.join('\n') : 'No tasks with due dates.'}`;
}

function predictCompletion(lists: List[]): string {
  const doneList = lists.find((l) => l.title?.toLowerCase().includes('done'));
  const completed = doneList ? (doneList.cards || []).length : 0;
  const total = lists.reduce((s, l) => s + (l.cards || []).length, 0);
  const remaining = total - completed;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  const avgPerWeek = Math.max(completed / 2, 1);
  const weeksLeft = Math.ceil(remaining / avgPerWeek);
  const estDate = new Date();
  estDate.setDate(estDate.getDate() + weeksLeft * 7);

  const riskLevel = pct < 30 ? '🔴 High Risk' : pct < 60 ? '🟡 Medium Risk' : '🟢 On Track';

  return `## Project Prediction\n\n- **Completion**: ${pct}% (${completed}/${total} tasks done)\n- **Remaining**: ${remaining} tasks\n- **Velocity**: ~${avgPerWeek.toFixed(1)} tasks/week (estimated)\n- **ETA**: ~${weeksLeft} week${weeksLeft !== 1 ? 's' : ''} (around ${estDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })})\n- **Risk**: ${riskLevel}\n\n### Tips\n- ${pct < 50 ? 'Focus on completing existing tasks before adding new ones' : 'Good progress! Keep the momentum'}\n- Review blocked/dependent tasks for bottlenecks`;
}

export default function AIView({ lists }: { lists: List[] }) {
  const [messages, setMessages] = useState<AIMessage[]>([
    { role: 'assistant', content: 'Welcome to **FlowSync AI**! I can help you:\n\n- 📋 **Summarize** your board\n- 🎯 **Suggest priorities** for your tasks\n- 📈 **Predict** when your project will finish\n\nClick a button below or ask anything!' },
  ]);
  const [processing, setProcessing] = useState(false);

  const actions = [
    { label: 'Summarize Board', icon: <ListTodo size={14} />, prompt: 'summarize', color: 'bg-accent-violet/10 text-accent-violet hover:bg-accent-violet/20' },
    { label: 'Suggest Priorities', icon: <AlertTriangle size={14} />, prompt: 'priorities', color: 'bg-accent-amber/10 text-accent-amber hover:bg-accent-amber/20' },
    { label: 'Predict Completion', icon: <TrendingUp size={14} />, prompt: 'predict', color: 'bg-accent-green/10 text-accent-green hover:bg-accent-green/20' },
  ];

  const handleAction = async (prompt: string) => {
    setProcessing(true);
    const userMsg: AIMessage = { role: 'user', content: `Please ${prompt === 'summarize' ? 'summarize my board' : prompt === 'priorities' ? 'suggest priorities' : 'predict project completion'}` };
    setMessages((prev) => [...prev, userMsg]);

    await new Promise((r) => setTimeout(r, 800));

    let response = '';
    switch (prompt) {
      case 'summarize': response = summarizeBoard(lists); break;
      case 'priorities': response = suggestPriorities(lists); break;
      case 'predict': response = predictCompletion(lists); break;
    }

    setMessages((prev) => [...prev, { role: 'assistant', content: response }]);
    setProcessing(false);
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4">
        {messages.map((msg, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'bg-accent-violet/20 text-text-bright'
                : 'card text-text-secondary'
            }`}>
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-1.5 mb-2 text-xs font-semibold text-accent-violet">
                  <Sparkles size={12} /> FlowSync AI
                </div>
              )}
              <div className="whitespace-pre-wrap prose prose-invert prose-sm max-w-none [&_strong]:text-text-primary [&_h2]:text-text-primary [&_h3]:text-text-secondary [&_h2]:text-base [&_h2]:font-semibold [&_h2]:mt-3 [&_h2]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-4">
                {msg.content}
              </div>
            </div>
          </motion.div>
        ))}
        {processing && (
          <div className="flex justify-start">
            <div className="card rounded-2xl px-4 py-3 flex items-center gap-2 text-sm text-text-muted">
              <Loader2 size={14} className="animate-spin text-accent-violet" /> Analyzing...
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-subtle">
        <div className="flex flex-wrap gap-2">
          {actions.map((a) => (
            <button
              key={a.prompt}
              onClick={() => handleAction(a.prompt)}
              disabled={processing}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-150 disabled:opacity-40 ${a.color}`}
            >
              {a.icon} {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
