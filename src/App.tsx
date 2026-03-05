import React, { useState, useEffect, useCallback } from 'react';
import { 
  Plus, 
  Save, 
  Trash2, 
  Play, 
  History, 
  Settings, 
  ChevronRight, 
  Command,
  MessageSquare,
  Sparkles,
  Search,
  Code,
  Layout,
  Cpu
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Prompt, Execution, ModelType } from './types';
import { runPrompt } from './services/gemini';

export default function App() {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [selectedPrompt, setSelectedPrompt] = useState<Prompt | null>(null);
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [output, setOutput] = useState<string>('');
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [selectedModel, setSelectedModel] = useState<ModelType>('gemini-3-flash-preview');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileView, setMobileView] = useState<'list' | 'editor' | 'results'>('list');

  // Fetch prompts on mount
  useEffect(() => {
    fetch('/api/prompts')
      .then(res => res.json())
      .then(setPrompts);
  }, []);

  // Fetch executions when prompt changes
  useEffect(() => {
    if (selectedPrompt) {
      fetch(`/api/executions/${selectedPrompt.id}`)
        .then(res => res.json())
        .then(setExecutions);
      
      // Initialize variables
      const vars: Record<string, string> = {};
      selectedPrompt.variables.forEach(v => {
        vars[v] = '';
      });
      setVariables(vars);
      setOutput('');
      
      // On mobile, switch to editor when a prompt is selected
      if (window.innerWidth < 768) {
        setMobileView('editor');
      }
    }
  }, [selectedPrompt]);

  const handleCreatePrompt = () => {
    const newPrompt: Prompt = {
      id: crypto.randomUUID(),
      title: 'Untitled Prompt',
      system_instruction: 'You are a helpful assistant.',
      user_prompt: 'Hello, how can I help you today?',
      variables: [],
      updated_at: new Date().toISOString()
    };
    setSelectedPrompt(newPrompt);
    if (window.innerWidth < 768) {
      setMobileView('editor');
    }
  };

  const handleSavePrompt = async () => {
    if (!selectedPrompt) return;
    setIsSaving(true);
    try {
      // Extract variables from user_prompt (e.g., {{name}})
      const matches = selectedPrompt.user_prompt.match(/{{(.*?)}}/g);
      const vars = matches ? Array.from(new Set(matches.map(m => m.slice(2, -2)))) : [];
      
      const updatedPrompt = { ...selectedPrompt, variables: vars };
      
      await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedPrompt)
      });
      
      setPrompts(prev => {
        const index = prev.findIndex(p => p.id === updatedPrompt.id);
        if (index >= 0) {
          const next = [...prev];
          next[index] = updatedPrompt;
          return next;
        }
        return [updatedPrompt, ...prev];
      });
      setSelectedPrompt(updatedPrompt);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeletePrompt = async (id: string) => {
    if (!confirm('Are you sure you want to delete this prompt?')) return;
    await fetch(`/api/prompts/${id}`, { method: 'DELETE' });
    setPrompts(prev => prev.filter(p => p.id !== id));
    if (selectedPrompt?.id === id) setSelectedPrompt(null);
  };

  const handleRunPrompt = async () => {
    if (!selectedPrompt) return;
    setIsLoading(true);
    if (window.innerWidth < 768) {
      setMobileView('results');
    }
    try {
      const result = await runPrompt(
        selectedModel,
        selectedPrompt.system_instruction,
        selectedPrompt.user_prompt,
        variables
      );
      setOutput(result);

      // Save execution
      const execution: Execution = {
        id: crypto.randomUUID(),
        prompt_id: selectedPrompt.id,
        input_variables: variables,
        output: result,
        model: selectedModel,
        created_at: new Date().toISOString()
      };

      await fetch('/api/executions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(execution)
      });

      setExecutions(prev => [execution, ...prev]);
    } catch (error) {
      setOutput(`Error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredPrompts = prompts.filter(p => 
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.user_prompt.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col md:flex-row h-screen bg-bg overflow-hidden">
      {/* Sidebar - Hidden on mobile unless list view is active */}
      <aside className={`
        ${mobileView === 'list' ? 'flex' : 'hidden'} 
        md:flex md:w-72 border-r border-line flex-col bg-bg h-full
      `}>
        <div className="p-4 border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Command className="w-5 h-5" />
            <span className="font-bold tracking-tighter uppercase text-sm">PromptCraft</span>
          </div>
          <button 
            onClick={handleCreatePrompt}
            className="p-1 hover:bg-ink hover:text-bg transition-colors rounded"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-line">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-30" />
            <input 
              type="text"
              placeholder="Search prompts..."
              className="w-full bg-transparent border border-line/20 rounded-md py-1.5 pl-9 pr-3 text-xs focus:outline-none focus:border-line transition-colors"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredPrompts.map(prompt => (
            <div 
              key={prompt.id}
              onClick={() => setSelectedPrompt(prompt)}
              className={`data-row p-4 group ${selectedPrompt?.id === prompt.id ? 'bg-ink text-bg' : ''}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold truncate pr-4">{prompt.title}</span>
                <button 
                  onClick={(e) => { e.stopPropagation(); handleDeletePrompt(prompt.id); }}
                  className={`opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity ${selectedPrompt?.id === prompt.id ? 'text-bg' : 'text-ink'}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="col-header">Updated</span>
                <span className="data-value text-[10px] opacity-60">
                  {new Date(prompt.updated_at || '').toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-line bg-bg/50">
          <div className="flex items-center gap-3 opacity-50 hover:opacity-100 transition-opacity cursor-pointer">
            <Settings className="w-4 h-4" />
            <span className="text-[10px] uppercase font-bold tracking-widest">Settings</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className={`
        flex-1 flex flex-col min-w-0 bg-white h-full
        ${mobileView !== 'list' ? 'flex' : 'hidden md:flex'}
      `}>
        {selectedPrompt ? (
          <>
            {/* Toolbar */}
            <header className="h-14 border-b border-line/10 flex items-center justify-between px-4 md:px-6 bg-white shrink-0">
              <div className="flex items-center gap-2 md:gap-4 flex-1 min-w-0">
                <button 
                  onClick={() => setMobileView('list')}
                  className="md:hidden p-1 hover:bg-bg rounded"
                >
                  <ChevronRight className="w-4 h-4 rotate-180" />
                </button>
                <input 
                  type="text"
                  className="text-sm font-bold bg-transparent border-none focus:ring-0 p-0 w-full truncate"
                  value={selectedPrompt.title}
                  onChange={e => setSelectedPrompt({ ...selectedPrompt, title: e.target.value })}
                />
              </div>
              <div className="flex items-center gap-2 md:gap-3">
                <select 
                  className="hidden sm:block text-[10px] font-mono uppercase bg-bg border border-line/10 rounded px-2 py-1 focus:outline-none"
                  value={selectedModel}
                  onChange={e => setSelectedModel(e.target.value as ModelType)}
                >
                  <option value="gemini-3-flash-preview">Flash 3.0</option>
                  <option value="gemini-3.1-pro-preview">Pro 3.1</option>
                  <option value="gemini-2.5-flash-image">Flash 2.5</option>
                </select>
                <button 
                  onClick={handleSavePrompt}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-2 md:px-3 py-1.5 bg-bg border border-line/10 rounded-md text-[10px] font-bold uppercase tracking-widest hover:bg-ink hover:text-bg transition-all disabled:opacity-50"
                >
                  <Save className="w-3 h-3" />
                  <span className="hidden sm:inline">{isSaving ? 'Saving...' : 'Save'}</span>
                </button>
                <button 
                  onClick={handleRunPrompt}
                  disabled={isLoading}
                  className="flex items-center gap-2 px-3 md:px-4 py-1.5 bg-ink text-bg rounded-md text-[10px] font-bold uppercase tracking-widest hover:bg-ink/90 transition-all disabled:opacity-50"
                >
                  <Play className="w-3 h-3" />
                  <span className="hidden sm:inline">{isLoading ? 'Running...' : 'Run'}</span>
                </button>
              </div>
            </header>

            <div className="flex-1 flex overflow-hidden relative">
              {/* Editor Section */}
              <div className={`
                flex-1 flex flex-col border-r border-line/10 overflow-y-auto p-4 md:p-6 space-y-6 md:space-y-8
                ${mobileView === 'editor' ? 'flex' : 'hidden md:flex'}
              `}>
                <section>
                  <div className="flex items-center gap-2 mb-3">
                    <Cpu className="w-4 h-4 opacity-40" />
                    <h3 className="col-header">System Instruction</h3>
                  </div>
                  <textarea 
                    className="w-full h-24 md:h-32 bg-bg/30 border border-line/5 rounded-lg p-3 md:p-4 text-xs font-mono focus:outline-none focus:border-line/20 transition-colors resize-none"
                    placeholder="Define the model's behavior..."
                    value={selectedPrompt.system_instruction}
                    onChange={e => setSelectedPrompt({ ...selectedPrompt, system_instruction: e.target.value })}
                  />
                </section>

                <section>
                  <div className="flex items-center gap-2 mb-3">
                    <MessageSquare className="w-4 h-4 opacity-40" />
                    <h3 className="col-header">User Prompt</h3>
                  </div>
                  <div className="relative">
                    <textarea 
                      className="w-full h-48 md:h-64 bg-bg/30 border border-line/5 rounded-lg p-3 md:p-4 text-xs font-mono focus:outline-none focus:border-line/20 transition-colors resize-none"
                      placeholder="Write your prompt here. Use {{variable}} for dynamic inputs."
                      value={selectedPrompt.user_prompt}
                      onChange={e => setSelectedPrompt({ ...selectedPrompt, user_prompt: e.target.value })}
                    />
                    <div className="absolute bottom-3 right-3 flex gap-2">
                       {selectedPrompt.variables.length > 0 && (
                         <div className="flex gap-1">
                           {selectedPrompt.variables.map(v => (
                             <span key={v} className="px-2 py-0.5 bg-ink/10 text-[9px] font-mono rounded uppercase">{v}</span>
                           ))}
                         </div>
                       )}
                    </div>
                  </div>
                </section>

                {selectedPrompt.variables.length > 0 && (
                  <section>
                    <div className="flex items-center gap-2 mb-3">
                      <Layout className="w-4 h-4 opacity-40" />
                      <h3 className="col-header">Variables</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {selectedPrompt.variables.map(v => (
                        <div key={v} className="space-y-1">
                          <label className="text-[10px] font-bold uppercase opacity-40">{v}</label>
                          <input 
                            type="text"
                            className="w-full bg-bg/30 border border-line/5 rounded px-3 py-2 text-xs font-mono focus:outline-none focus:border-line/20"
                            value={variables[v] || ''}
                            onChange={e => setVariables({ ...variables, [v]: e.target.value })}
                          />
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              {/* Results Section */}
              <div className={`
                w-full md:w-1/3 flex flex-col bg-bg/20 overflow-hidden
                ${mobileView === 'results' ? 'flex' : 'hidden md:flex'}
              `}>
                <div className="p-4 border-b border-line/10 flex items-center justify-between bg-white/50 shrink-0">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 opacity-40" />
                    <h3 className="col-header">Output</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {output && (
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(output);
                        }}
                        className="text-[10px] font-bold uppercase opacity-40 hover:opacity-100 transition-opacity px-2 py-1 border border-line/10 rounded"
                      >
                        Copy
                      </button>
                    )}
                    {output && (
                      <button 
                        onClick={() => setOutput('')}
                        className="text-[10px] font-bold uppercase opacity-40 hover:opacity-100 transition-opacity"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 md:p-6">
                  <AnimatePresence mode="wait">
                    {isLoading ? (
                      <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex flex-col items-center justify-center h-full min-h-[200px] space-y-4 opacity-30"
                      >
                        <div className="w-8 h-8 border-2 border-ink border-t-transparent rounded-full animate-spin" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Generating...</span>
                      </motion.div>
                    ) : output ? (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="prose prose-sm max-w-none"
                      >
                        <div className="text-xs font-mono whitespace-pre-wrap leading-relaxed">
                          {output}
                        </div>
                      </motion.div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-full min-h-[200px] opacity-20 text-center">
                        <History className="w-12 h-12 mb-4" />
                        <p className="text-[10px] font-bold uppercase tracking-widest">No output yet</p>
                        <p className="text-[9px] mt-2">Run the prompt to see results</p>
                      </div>
                    )}
                  </AnimatePresence>
                </div>

                {/* History Tab */}
                <div className="h-1/3 border-t border-line/10 bg-white/50 flex flex-col shrink-0">
                  <div className="p-3 border-b border-line/10 flex items-center gap-2">
                    <History className="w-3 h-3 opacity-40" />
                    <h3 className="col-header">History</h3>
                  </div>
                  <div className="flex-1 overflow-y-auto">
                    {executions.length === 0 ? (
                      <div className="p-8 text-center opacity-20">
                        <span className="text-[9px] font-bold uppercase">No history</span>
                      </div>
                    ) : (
                      executions.map(exec => (
                        <div 
                          key={exec.id}
                          onClick={() => setOutput(exec.output)}
                          className="p-3 border-b border-line/5 hover:bg-ink hover:text-bg transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] font-bold uppercase opacity-60 group-hover:opacity-100">{exec.model}</span>
                            <span className="text-[9px] opacity-40 group-hover:opacity-60">
                              {new Date(exec.created_at).toLocaleTimeString()}
                            </span>
                          </div>
                          <p className="text-[10px] line-clamp-2 opacity-80 group-hover:opacity-100">{exec.output}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Bottom Nav */}
            <nav className="md:hidden h-16 border-t border-line bg-bg flex items-center justify-around px-4 shrink-0">
              <button 
                onClick={() => setMobileView('list')}
                className={`flex flex-col items-center gap-1 ${mobileView === 'list' ? 'text-ink' : 'opacity-40'}`}
              >
                <Layout className="w-5 h-5" />
                <span className="text-[8px] font-bold uppercase">Prompts</span>
              </button>
              <button 
                onClick={() => setMobileView('editor')}
                className={`flex flex-col items-center gap-1 ${mobileView === 'editor' ? 'text-ink' : 'opacity-40'}`}
              >
                <Code className="w-5 h-5" />
                <span className="text-[8px] font-bold uppercase">Editor</span>
              </button>
              <button 
                onClick={() => setMobileView('results')}
                className={`flex flex-col items-center gap-1 ${mobileView === 'results' ? 'text-ink' : 'opacity-40'}`}
              >
                <Sparkles className="w-5 h-5" />
                <span className="text-[8px] font-bold uppercase">Results</span>
              </button>
            </nav>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center bg-bg/10 p-6">
            <div className="max-w-md text-center space-y-6">
              <div className="w-16 h-16 md:w-20 md:h-20 bg-ink text-bg rounded-2xl flex items-center justify-center mx-auto shadow-2xl rotate-3">
                <Command className="w-8 h-8 md:w-10 md:h-10" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl md:text-3xl font-bold tracking-tighter uppercase">PromptCraft Studio</h1>
                <p className="text-xs md:text-sm opacity-50">Select a prompt from the sidebar or create a new one to start engineering.</p>
              </div>
              <button 
                onClick={handleCreatePrompt}
                className="inline-flex items-center gap-2 px-6 py-3 bg-ink text-bg rounded-full text-xs font-bold uppercase tracking-widest hover:scale-105 transition-transform"
              >
                <Plus className="w-4 h-4" />
                Create New Prompt
              </button>
            </div>
            
            {/* Mobile Nav for empty state */}
            <nav className="md:hidden absolute bottom-0 left-0 right-0 h-16 border-t border-line bg-bg flex items-center justify-around px-4">
              <button 
                onClick={() => setMobileView('list')}
                className={`flex flex-col items-center gap-1 ${mobileView === 'list' ? 'text-ink' : 'opacity-40'}`}
              >
                <Layout className="w-5 h-5" />
                <span className="text-[8px] font-bold uppercase">Prompts</span>
              </button>
              <button 
                disabled
                className="flex flex-col items-center gap-1 opacity-10 cursor-not-allowed"
              >
                <Code className="w-5 h-5" />
                <span className="text-[8px] font-bold uppercase">Editor</span>
              </button>
              <button 
                disabled
                className="flex flex-col items-center gap-1 opacity-10 cursor-not-allowed"
              >
                <Sparkles className="w-5 h-5" />
                <span className="text-[8px] font-bold uppercase">Results</span>
              </button>
            </nav>
          </div>
        )}
      </main>
    </div>
  );
}
