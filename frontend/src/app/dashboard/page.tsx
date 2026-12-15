'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  Mail, Inbox, Send, CheckCircle, XCircle, AlertCircle, 
  Building2, Settings, LogOut, Menu, X, ChevronRight,
  RefreshCw, Plus, Eye, Edit2, Trash2, CreditCard, Clock,
  FileText, FileCheck, Search, Download, Loader2
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { pl } from 'date-fns/locale';
import { orgApi, billingApi, settingsApi, ksefApi } from '@/lib/api';
import { useOrgStore } from '@/lib/store';

interface Task {
  id: string;
  subject: string;
  snippet: string;
  category: string;
  summary: string;
  extracted: Record<string, any>;
  draft_reply: string;
  status: string;
  created_at: string;
}

interface Stats {
  total_processed: number;
  pending_approval: number;
  approved_sent: number;
  time_saved_hours: number;
}

const categoryColors: Record<string, string> = {
  FAKTURA: 'bg-amber-100 text-amber-800',
  ZAPYTANIE_OFERTOWE: 'bg-blue-100 text-blue-800',
  ZAMOWIENIE: 'bg-green-100 text-green-800',
  SPAM: 'bg-slate-100 text-slate-800',
  INNE: 'bg-purple-100 text-purple-800',
};

const statusColors: Record<string, string> = {
  pending_approval: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  sent: 'bg-blue-100 text-blue-800',
};

export default function DashboardPage() {
  const router = useRouter();
  const { orgId, orgName, clearOrg } = useOrgStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'tasks' | 'stats' | 'email' | 'billing' | 'settings' | 'ksef'>('tasks');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [showTaskDetail, setShowTaskDetail] = useState<Task | null>(null);
  const [emailForm, setEmailForm] = useState({ provider: 'gmail', email: '', password: '' });
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    if (!orgId) {
      router.push('/login');
      return;
    }
    loadData();
  }, [orgId, router]);

  const loadData = async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const [tasksRes, statsRes] = await Promise.all([
        orgApi.getTasks(orgId),
        orgApi.getStats(orgId),
      ]);
      setTasks(tasksRes.data);
      setStats(statsRes.data);
    } catch (err) {
      console.error('Błąd ładowania danych:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    if (!orgId) return;
    setSyncing(true);
    try {
      await orgApi.syncEmails(orgId);
      await loadData();
    } catch (err) {
      alert('Błąd synchronizacji: ' + (err as any).response?.data?.detail || 'Spróbuj ponownie');
    } finally {
      setSyncing(false);
    }
  };

  const handleTaskAction = async (taskId: string, action: string, reply_text?: string) => {
    try {
      await orgApi.taskAction(taskId, action, reply_text);
      await loadData();
      setShowTaskDetail(null);
    } catch (err) {
      alert('Błąd: ' + (err as any).response?.data?.detail);
    }
  };

  const handleConnectEmail = async () => {
    if (!orgId) return;
    setConnecting(true);
    try {
      await orgApi.connectEmail(orgId, emailForm);
      await loadData();
      setEmailForm({ provider: 'gmail', email: '', password: '' });
    } catch (err) {
      alert('Błąd połączenia: ' + (err as any).response?.data?.detail);
    } finally {
      setConnecting(false);
    }
  };

  const handleCheckout = async (plan: string) => {
    if (!orgId) return;
    try {
      const res = await billingApi.checkout({
        org_id: orgId,
        plan,
        success_url: `${window.location.origin}/dashboard?success=true`,
        cancel_url: `${window.location.origin}/dashboard?canceled=true`,
      });
      window.location.href = res.data.checkout_url;
    } catch (err) {
      alert('Błąd: ' + (err as any).response?.data?.detail);
    }
  };

  if (!orgId) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 transform transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex flex-col h-full">
          <div className="p-4 border-b border-slate-200">
            <Link href="/dashboard" className="flex items-center gap-2 text-xl font-bold text-primary-600">
              <Building2 className="w-8 h-8" />
              Vero Backoffice
            </Link>
            <p className="text-xs text-slate-500 mt-1 truncate">{orgName}</p>
          </div>
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {[
              { id: 'tasks', label: 'Kolejka zadań', icon: Inbox, badge: stats?.pending_approval },
              { id: 'stats', label: 'Statystyki', icon: CheckCircle },
              { id: 'email', label: 'Połączenie e-mail', icon: Mail },
              { id: 'ksef', label: 'KSeF / VAT', icon: FileCheck },
              { id: 'billing', label: 'Subskrypcja', icon: CreditCard },
              { id: 'settings', label: 'Ustawienia', icon: Settings },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id as any); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === item.id 
                    ? 'bg-primary-50 text-primary-700' 
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="ml-auto bg-primary-600 text-white text-xs px-2 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="p-4 border-t border-slate-200">
            <button
              onClick={() => { clearOrg(); router.push('/login'); }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <LogOut className="w-5 h-5" />
              Wyloguj się
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="flex-1 lg:flex-none">
              <h1 className="text-lg sm:text-xl font-semibold text-slate-900">
                {activeTab === 'tasks' && 'Kolejka zadań do zatwierdzenia'}
                {activeTab === 'stats' && 'Statystyki i wydajność'}
                {activeTab === 'email' && 'Połączenie skrzynki e-mail'}
                {activeTab === 'ksef' && 'KSeF / Biała Lista VAT'}
                {activeTab === 'billing' && 'Zarządzanie subskrypcją'}
                {activeTab === 'settings' && 'Ustawienia automatyzacji'}
              </h1>
            </div>
            <div className="flex items-center gap-4">
              {activeTab === 'tasks' && (
                <button
                  onClick={handleSync}
                  disabled={syncing || loading}
                  className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className={`w-5 h-5 ${syncing ? 'animate-spin' : ''}`} />
                  Synchronizuj
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="p-4 sm:p-6 lg:p-8">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <RefreshCw className="w-8 h-8 animate-spin text-primary-600" />
            </div>
          ) : activeTab === 'tasks' ? (
            <TasksView 
              tasks={tasks} 
              onTaskClick={setShowTaskDetail}
              onAction={handleTaskAction}
            />
          ) : activeTab === 'stats' ? (
            <StatsView stats={stats} />
          ) : activeTab === 'email' ? (
            <EmailView 
              form={emailForm} 
              onFormChange={setEmailForm}
              onConnect={handleConnectEmail}
              connecting={connecting}
            />
          ) : activeTab === 'ksef' ? (
            <KSeFView 
              orgId={orgId}
            />
          ) : activeTab === 'billing' ? (
            <BillingView onCheckout={handleCheckout} />
          ) : (
            <SettingsView />
          )}
        </main>
      </div>

      {/* Task Detail Modal */}
      {showTaskDetail && (
        <TaskDetailModal 
          task={showTaskDetail} 
          onClose={() => setShowTaskDetail(null)}
          onAction={handleTaskAction}
        />
      )}
    </div>
  );
}

function TasksView({ tasks, onTaskClick, onAction }: { tasks: Task[]; onTaskClick: (t: Task) => void; onAction: (id: string, action: string, reply?: string) => void }) {
  const pendingTasks = tasks.filter(t => t.status === 'pending_approval');
  const otherTasks = tasks.filter(t => t.status !== 'pending_approval');

  return (
    <div className="space-y-6">
      {/* Pending tasks */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Do zatwierdzenia ({pendingTasks.length})</h2>
        </div>
        {pendingTasks.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
            <Inbox className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-slate-900 font-medium mb-1">Brak zadań do zatwierdzenia</h3>
            <p className="text-slate-500">Nowe e-maile pojawią się tutaj automatycznie po synchronizacji.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingTasks.map(task => (
              <TaskCard key={task.id} task={task} onClick={() => onTaskClick(task)} onAction={onAction} />
            ))}
          </div>
        )}
      </div>

      {/* History */}
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Historia ({otherTasks.length})</h2>
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-slate-500">Temat</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-slate-500">Kategoria</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-slate-500">Status</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-slate-500">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {otherTasks.slice(0, 20).map(task => (
                <tr key={task.id} className="hover:bg-slate-50" onClick={() => onTaskClick(task)}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900 truncate max-w-xs">{task.subject}</p>
                    <p className="text-sm text-slate-500 truncate max-w-xs">{task.snippet}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 text-xs font-medium rounded ${categoryColors[task.category] || 'bg-slate-100 text-slate-800'}`}>
                      {task.category.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 text-xs font-medium rounded ${statusColors[task.status] || 'bg-slate-100 text-slate-800'}`}>
                      {task.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-500">
                    {formatDistanceToNow(new Date(task.created_at), { addSuffix: true, locale: pl })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function TaskCard({ task, onClick, onAction }: { task: Task; onClick: () => void; onAction: (id: string, action: string, reply?: string) => void }) {
  return (
    <div 
      className="bg-white rounded-xl border border-slate-200 p-4 hover:border-primary-300 hover:shadow-md transition-all cursor-pointer"
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2 py-1 text-xs font-medium rounded ${categoryColors[task.category] || 'bg-slate-100 text-slate-800'}`}>
              {task.category.replace('_', ' ')}
            </span>
            <span className="text-xs text-slate-500">
              {formatDistanceToNow(new Date(task.created_at), { addSuffix: true, locale: pl })}
            </span>
          </div>
          <h3 className="font-medium text-slate-900 truncate">{task.subject}</h3>
          <p className="text-sm text-slate-500 mt-1 line-clamp-2">{task.summary}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); onAction(task.id, 'approve'); }}
            className="px-3 py-1.5 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors"
          >
            Zatwierdź
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onAction(task.id, 'reject'); }}
            className="px-3 py-1.5 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-200 transition-colors"
          >
            Odrzuć
          </button>
        </div>
      </div>
    </div>
  );
}

function TaskDetailModal({ task, onClose, onAction }: { task: Task; onClose: () => void; onAction: (id: string, action: string, reply?: string) => void }) {
  const [replyText, setReplyText] = useState(task.draft_reply || '');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="p-6 border-b border-slate-200 flex items-start justify-between">
          <div>
            <span className={`px-2 py-1 text-xs font-medium rounded ${categoryColors[task.category] || 'bg-slate-100 text-slate-800'}`}>
              {task.category.replace('_', ' ')}
            </span>
            <h3 className="mt-2 text-xl font-semibold text-slate-900">{task.subject}</h3>
            <p className="text-sm text-slate-500 mt-1">{format(new Date(task.created_at), 'PPpp', { locale: pl })}</p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Extracted data */}
          <div>
            <h4 className="font-medium text-slate-900 mb-3">Wyciągnięte dane</h4>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              {Object.entries(task.extracted).map(([key, value]) => (
                <div key={key} className="bg-slate-50 rounded-lg p-3">
                  <dt className="text-slate-500 capitalize">{key.replace(/_/g, ' ')}</dt>
                  <dd className="font-medium text-slate-900">{typeof value === 'object' ? JSON.stringify(value) : value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Original snippet */}
          <div>
            <h4 className="font-medium text-slate-900 mb-3">Fragment oryginalnej wiadomości</h4>
            <pre className="bg-slate-100 p-4 rounded-lg text-sm text-slate-700 whitespace-pre-wrap max-h-48 overflow-auto">
              {task.snippet}
            </pre>
          </div>

          {/* Reply editor */}
          <div>
            <h4 className="font-medium text-slate-900 mb-3">Szkic odpowiedzi (edytowalny)</h4>
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              className="w-full min-h-[150px] p-4 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none font-mono text-sm"
              placeholder="Edytuj odpowiedź przed zatwierdzeniem..."
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              onClick={() => { onAction(task.id, 'reject'); onClose(); }}
              className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-medium hover:bg-slate-200 transition-colors"
            >
              Odrzuć
            </button>
            <button
              onClick={() => { onAction(task.id, 'edit_reply', replyText); }}
              className="px-4 py-2 bg-primary-100 text-primary-700 rounded-lg font-medium hover:bg-primary-200 transition-colors"
            >
              Zapisz zmiany
            </button>
            <button
              onClick={() => { onAction(task.id, 'approve', replyText); onClose(); }}
              className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors flex items-center gap-2"
            >
              <CheckCircle className="w-4 h-4" />
              Zatwierdź i wyślij
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatsView({ stats }: { stats: Stats | null }) {
  if (!stats) return null;
  const cards = [
    { label: 'Przetworzonych maili', value: stats.total_processed, icon: Mail, color: 'bg-blue-500' },
    { label: 'Do zatwierdzenia', value: stats.pending_approval, icon: AlertCircle, color: 'bg-yellow-500' },
    { label: 'Zatwierdzonych i wysłanych', value: stats.approved_sent, icon: CheckCircle, color: 'bg-green-500' },
    { label: 'Zaoszczędzone godziny', value: stats.time_saved_hours, icon: Clock, color: 'bg-purple-500', decimal: true },
  ];

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">{card.label}</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">
                  {card.decimal ? card.value.toFixed(1) : card.value}
                </p>
              </div>
              <div className={`p-3 rounded-lg ${card.color}`}>
                <card.icon className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Jak to liczymy?</h3>
        <ul className="space-y-2 text-slate-600 text-sm">
          <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-green-500" /> Średnio 9 minut ręcznej pracy na jeden e-mail (czytanie, kategoryzacja, ekstrakcja danych, pisanie odpowiedzi)</li>
          <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-green-500" /> Czas zaoszczędzony = liczba przetworzonych maili × 9 minut</li>
          <li className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-green-500" /> Tylko zatwierdzone (approved + sent) mail wchodzą w statystyki wysłanych</li>
        </ul>
      </div>
    </div>
  );
}

function EmailView({ form, onFormChange, onConnect, connecting }: { form: any; onFormChange: any; onConnect: () => void; connecting: boolean }) {
  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Połącz swoją skrzynkę e-mail</h3>
        <p className="text-slate-600 mb-6">
          Wybierz providera i wprowadź dane logowania. Używamy szyfrowania AES-256 dla tokenów.
          Dla Gmail/Outlook zalecamy hasła aplikacji (App Passwords).
        </p>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Provider</label>
            <select
              value={form.provider}
              onChange={(e) => onFormChange({ ...form, provider: e.target.value })}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
            >
              <option value="gmail">Gmail / Google Workspace (IMAP)</option>
              <option value="microsoft">Microsoft 365 / Outlook (IMAP)</option>
              <option value="imap">Inny serwer IMAP</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => onFormChange({ ...form, email: e.target.value })}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
              placeholder="twoja@firma.pl"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Hasło / App Password</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => onFormChange({ ...form, password: e.target.value })}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
              placeholder="Hasło aplikacji (nie hasło do konta Google/Microsoft)"
            />
            <p className="text-xs text-slate-500 mt-1">Dla Gmail: Ustawienia → Bezpieczeństwo → Weryfikacja 2-etapowa → Hasła aplikacji</p>
          </div>

          <button
            onClick={onConnect}
            disabled={connecting || !form.email || !form.password}
            className="w-full py-3 px-4 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            {connecting ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin" />
                Łączenie...
              </>
            ) : (
              <>
                <Mail className="w-5 h-5" />
                Połącz skrzynkę
              </>
            )}
          </button>
        </div>
      </div>

      <div className="bg-slate-50 rounded-xl p-6">
        <h4 className="font-medium text-slate-900 mb-3">Instrukcja krok po kroku</h4>
        <ol className="space-y-2 text-sm text-slate-600 list-decimal list-inside">
          <li>Włącz weryfikację dwuetapową na koncie Google/Microsoft</li>
          <li>Wygeneruj hasło aplikacji (App Password) - to bezpieczniejsze niż podawanie głównego hasła</li>
          <li>Wpisz swój email i wygenerowane hasło aplikacji powyżej</li>
          <li>Kliknij "Połącz skrzynkę" - system zaszyfruje dane i zapisze je bezpiecznie</li>
          <li>System co 5 minut będzie sprawdzał nowe wiadomości i przetwarzał je przez AI</li>
        </ol>
      </div>
    </div>
  );
}

function BillingView({ onCheckout }: { onCheckout: (plan: string) => void }) {
  const plans = [
    { name: 'Starter', price: 99, period: 'mies', features: ['Do 500 maili/mies', '1 skrzynka e-mail', 'Podstawowa ekstrakcja', 'Email support'], cta: 'Wybierz Starter', planKey: 'starter' },
    { name: 'Pro', price: 299, period: 'mies', features: ['Do 5000 maili/mies', '5 skrzynek e-mail', 'Zaawansowane reguły', 'Priorytetowe wsparcie', 'Webhooki'], cta: 'Wybierz Pro', planKey: 'pro', popular: true },
    { name: 'Enterprise', price: 799, period: 'mies', features: ['Nieograniczona ilość', 'Nielimitowane skrzynki', 'Własne modele AI', 'Dedykowany opiekun', 'SLA 99.9%'], cta: 'Kontakt handlowy', planKey: 'enterprise' },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Zarządzaj subskrypcją</h2>
        <p className="text-slate-600">Wybierz plan مناسب do potrzeb Twojej firmy. Możesz zmieniać plan w każdej chwili.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {plans.map((plan, i) => (
          <div 
            key={i} 
            className={`relative p-6 rounded-2xl border ${
              plan.popular 
                ? 'border-primary-500 bg-primary-50 shadow-lg' 
                : 'border-slate-200 bg-white'
            }`}
          >
            {plan.popular && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary-600 text-white px-3 py-1 rounded-full text-sm font-medium">
                Najpopularniejszy
              </div>
            )}
            <h3 className="text-xl font-semibold text-slate-900 mb-2">{plan.name}</h3>
            <div className="mb-6">
              <span className="text-4xl font-bold text-slate-900">{plan.price}</span>
              <span className="text-slate-500">/{plan.period}</span>
            </div>
            <ul className="space-y-3 mb-8">
              {plan.features.map((feature, j) => (
                <li key={j} className="flex items-center gap-3 text-slate-600">
                  <CheckCircle className="w-5 h-5 text-primary-600 flex-shrink-0" />
                  {feature}
                </li>
              ))}
            </ul>
            <button
              onClick={() => onCheckout(plan.planKey)}
              className={`w-full py-3 px-4 rounded-lg font-semibold text-center transition-colors ${
                plan.popular
                  ? 'bg-primary-600 text-white hover:bg-primary-700'
                  : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
              }`}
            >
              {plan.cta}
            </button>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Portal klienta Stripe</h3>
        <p className="text-slate-600 mb-4">Zarządzaj płatnościami, fakturami, metodami płatności i anulowaniem subskrypcji w bezpiecznym portalu Stripe.</p>
        <button className="px-6 py-3 bg-slate-100 text-slate-900 rounded-lg font-medium hover:bg-slate-200 transition-colors flex items-center gap-2">
          <CreditCard className="w-5 h-5" />
          Otwórz portal Stripe
        </button>
      </div>
    </div>
  );
}

function KSeFView({ orgId }: { orgId: string }) {
  const [nip, setNip] = useState('');
  const [vatResult, setVatResult] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [activeTab, setActiveTab] = useState<'verify' | 'invoices'>('verify');

  const handleVerify = async () => {
    if (!nip || nip.replace(/[-\s]/g, '').length !== 10) {
      alert('Wpisz poprawny NIP (10 cyfr)');
      return;
    }
    setVerifying(true);
    try {
      const res = await ksefApi.verifyVat(nip);
      setVatResult(res.data);
    } catch (err: any) {
      alert('Błąd weryfikacji: ' + (err.response?.data?.detail || err.message));
    } finally {
      setVerifying(false);
    }
  };

  const handleLoadInvoices = async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const res = await ksefApi.getInvoices(orgId);
      setInvoices(res.data.invoices || []);
    } catch (err: any) {
      alert('Błąd pobierania faktur: ' + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    if (!orgId) return;
    setSyncing(true);
    try {
      await ksefApi.syncInvoices(orgId);
      await handleLoadInvoices();
      alert('Synchronizacja zakończona');
    } catch (err: any) {
      alert('Błąd synchronizacji: ' + (err.response?.data?.detail || err.message));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('verify')}
          className={`px-6 py-3 font-medium border-b-2 transition-colors ${
            activeTab === 'verify' 
              ? 'border-primary-600 text-primary-600' 
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <FileCheck className="w-5 h-5 inline mr-2" />
          Weryfikacja NIP (Biała Lista VAT)
        </button>
        <button
          onClick={() => { setActiveTab('invoices'); handleLoadInvoices(); }}
          className={`px-6 py-3 font-medium border-b-2 transition-colors ${
            activeTab === 'invoices' 
              ? 'border-primary-600 text-primary-600' 
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <FileText className="w-5 h-5 inline mr-2" />
          E-faktury z KSeF
        </button>
      </div>

      {activeTab === 'verify' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Weryfikacja kontrahenta na Białej Liście VAT</h3>
          <p className="text-slate-600 mb-6">
            Sprawdź status podatkowy kontrahenta przed wystawieniem faktury lub płatnością.
            Dane pochodzą z urzędowego rejestru Ministerstwa Finansów.
          </p>
          
          <div className="flex gap-4 mb-6">
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-2">NIP kontrahenta</label>
              <input
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="123-456-78-90"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                maxLength={13}
              />
            </div>
            <button
              onClick={handleVerify}
              disabled={verifying || !nip}
              className="self-end px-6 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50 transition-colors flex items-center gap-2"
            >
              {verifying ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Sprawdzanie...
                </>
              ) : (
                <>
                  <Search className="w-5 h-5" />
                  Sprawdź NIP
                </>
              )}
            </button>
          </div>

          {vatResult && (
            <div className={`rounded-xl p-6 ${vatResult.is_active_vat ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'} border`}>
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-slate-900">
                  {vatResult.is_active_vat ? (
                    <>
                      <FileCheck className="w-5 h-5 inline text-green-600 mr-2" />
                      Kontrahent jest czynnym podatnikiem VAT
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-5 h-5 inline text-red-600 mr-2" />
                      UWAGA: Kontrahent NIE jest czynnym podatnikiem VAT
                    </>
                  )}
                </h4>
                {vatResult.note && <span className="text-xs text-slate-500">{vatResult.note}</span>}
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-slate-500">NIP</dt>
                  <dd className="font-mono font-medium text-slate-900">{vatResult.nip}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Nazwa</dt>
                  <dd className="font-medium text-slate-900">{vatResult.name}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Status VAT</dt>
                  <dd className="font-medium text-slate-900">{vatResult.status_vat}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Sprawdzono</dt>
                  <dd className="font-medium text-slate-900">{vatResult.checked_at}</dd>
                </div>
                {vatResult.account_numbers && vatResult.account_numbers.length > 0 && (
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">Numery kont bankowych</dt>
                    <dd className="font-mono text-sm text-slate-900 mt-1">
                      <ul className="list-disc list-inside space-y-1">
                        {vatResult.account_numbers.map((acc: string, i: number) => (
                          <li key={i}>{acc}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      )}

      {activeTab === 'invoices' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-slate-900">E-faktury z KSeF</h3>
            <div className="flex gap-2">
              <button
                onClick={handleLoadInvoices}
                disabled={loading}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-medium hover:bg-slate-200 disabled:opacity-50 transition-colors flex items-center gap-2"
              >
                <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                Odśwież
              </button>
              <button
                onClick={handleSync}
                disabled={syncing}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50 transition-colors flex items-center gap-2"
              >
                <Loader2 className={`w-5 h-5 ${syncing ? 'animate-spin' : ''}`} />
                Synchronizuj z KSeF
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="w-8 h-8 animate-spin text-primary-600" />
            </div>
          ) : invoices.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-slate-900 font-medium mb-1">Brak e-faktur</h3>
              <p className="text-slate-500">Kliknij \"Synchronizuj z KSeF\" aby pobrać faktury ustrukturyzowane.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-slate-500">Numer faktury</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-slate-500">Sprzedawca</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-slate-500">NIP</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-slate-500">Data</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-500">Brutto</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-slate-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {invoices.map(inv => (
                    <tr key={inv.ksef_invoice_ref} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-sm text-slate-900">{inv.invoice_number}</td>
                      <td className="px-4 py-3 text-sm text-slate-900">{inv.seller_name}</td>
                      <td className="px-4 py-3 font-mono text-sm text-slate-500">{inv.seller_nip}</td>
                      <td className="px-4 py-3 text-sm text-slate-500">{inv.issue_date}</td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900">{inv.gross_amount} {inv.currency}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-1 text-xs font-medium rounded bg-green-100 text-green-800">
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SettingsView() {
  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Reguły automatyzacji</h3>
        <p className="text-slate-600 mb-6">Zdefiniuj własne reguły przetwarzania dla różnych typów wiadomości.</p>
        <button className="px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Dodaj regułę
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Bezpieczeństwo</h3>
        <div className="space-y-4">
          <label className="flex items-center justify-between">
            <div>
              <p className="font-medium text-slate-900">Wymagaj zatwierdzenia przed wysłaniem</p>
              <p className="text-sm text-slate-500">Human-in-the-loop - każda odpowiedź wymaga akceptacji</p>
            </div>
            <input type="checkbox" defaultChecked className="w-5 h-5 text-primary-600 rounded border-slate-300" />
          </label>
          <label className="flex items-center justify-between">
            <div>
              <p className="font-medium text-slate-900">Szyfruj dane w bazie</p>
              <p className="text-sm text-slate-500">AES-256 dla tokenów e-mail i wrażliwych danych</p>
            </div>
            <input type="checkbox" defaultChecked disabled className="w-5 h-5 text-primary-600 rounded border-slate-300" />
          </label>
        </div>
      </div>
    </div>
  );
}
