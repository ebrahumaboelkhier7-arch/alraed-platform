import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Search, Paperclip, Send, Trash2, Ban, ShieldCheck, CheckCheck, Check, X, User, RefreshCw } from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import { useLiveUpdates } from './hooks/useLiveUpdates';
import { getGradeLabel } from './utils/grades';

const normalizeMediaUrl = (value?: string | null) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
  if (raw.startsWith('/')) return raw;
  if (raw.startsWith('uploads/')) return `/${raw}`;
  return raw;
};

function formatTime(value?: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
}

function MessageComposer({ onSend, disabled }: { onSend: (text: string, file?: File | null) => Promise<void>, disabled?: boolean }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const submit = async () => {
    if (!text.trim() && !file) return;
    await onSend(text.trim(), file);
    setText('');
    setFile(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="border-t border-white/10 p-4 bg-slate-950/70 rounded-b-[2rem]">
      {file ? <div className="mb-3 inline-flex items-center gap-2 rounded-2xl border border-sky-400/20 bg-sky-500/10 px-3 py-2 text-xs font-black text-sky-100">📎 {file.name}<button onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ''; }}><X size={14} /></button></div> : null}
      <div className="flex items-end gap-3">
        <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} className="w-12 h-12 rounded-2xl border border-white/10 bg-white/5 text-slate-100 flex items-center justify-center disabled:opacity-50"><Paperclip size={18} /></button>
        <input ref={inputRef} type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <textarea value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }} placeholder={disabled ? 'المحادثة موقوفة حاليًا' : 'اكتب رسالتك هنا...'} className="flex-1 min-h-[52px] max-h-32 rounded-[1.5rem] border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30 resize-none disabled:opacity-60" />
        <button type="button" disabled={disabled || (!text.trim() && !file)} onClick={submit} className="w-12 h-12 rounded-2xl bg-gradient-to-l from-blue-500 to-cyan-400 text-white flex items-center justify-center disabled:opacity-50"><Send size={18} /></button>
      </div>
    </div>
  );
}

function MessageBubble({ item, canDelete, onDelete }: any) {
  const isImage = String(item.attachment_mime || '').startsWith('image/');
  return (
    <div className={`flex ${item.is_mine ? 'justify-start' : 'justify-end'}`}>
      <div className={`max-w-[82%] rounded-[1.6rem] px-4 py-3 shadow-lg ${item.is_mine ? 'bg-gradient-to-l from-blue-600 to-cyan-500 text-white' : 'bg-slate-900/85 text-white border border-slate-700'}`}>
        {item.body ? <div className="whitespace-pre-wrap text-sm font-bold leading-7">{item.body}</div> : null}
        {item.attachment_url ? (
          <div className={`${item.body ? 'mt-3' : ''}`}>
            {isImage ? <img src={normalizeMediaUrl(item.attachment_url)} className="max-h-72 rounded-2xl border border-slate-700/70" /> : null}
            <a href={normalizeMediaUrl(item.attachment_url)} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-black ${item.is_mine ? 'border-white/20 bg-white/10 text-white' : 'border-slate-600 bg-slate-900 text-slate-200'}`}>
              📎 {item.attachment_name || 'مرفق'}
            </a>
          </div>
        ) : null}
        <div className={`mt-2 flex items-center gap-2 text-[11px] ${item.is_mine ? 'text-blue-50/90' : 'text-slate-400'}`}>
          <span>{formatTime(item.created_at)}</span>
          {item.is_mine ? (
            item.seen_by_student || item.seen_by_staff ? <CheckCheck size={13} /> : <Check size={13} />
          ) : null}
          {canDelete ? <button onClick={() => onDelete(item.id)} className="opacity-80 hover:opacity-100"><Trash2 size={13} /></button> : null}
        </div>
      </div>
    </div>
  );
}

export default function MessageCenter() {
  const { user, apiFetch, fileUploadAttachment } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'supervisor';
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConversation, setActiveConversation] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [studentResults, setStudentResults] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async (keepSelection = true) => {
    const res = await apiFetch(`/api/messages/conversations${search ? `?q=${encodeURIComponent(search)}` : ''}`);
    if (!res?.ok) return;
    const data = await res.json();
    const nextConversations = Array.isArray(data) ? data : [];
    setConversations(nextConversations);

    if (!keepSelection) {
      setActiveConversation(nextConversations[0] || null);
      return;
    }

    if (!activeConversation?.id) return;
    const fresh = nextConversations.find((item: any) => Number(item.id) === Number(activeConversation.id));
    setActiveConversation(fresh || null);
    if (!fresh) setMessages([]);
  }, [apiFetch, search, activeConversation?.id]);

  const loadMessages = useCallback(async (conversationId: number) => {
    const res = await apiFetch(`/api/messages/conversations/${conversationId}/messages`);
    if (!res?.ok) return;
    const data = await res.json();
    setActiveConversation(data.conversation || null);
    setMessages(Array.isArray(data.messages) ? data.messages : []);
  }, [apiFetch]);

  useEffect(() => { if (user) loadConversations(false); }, [user?.id]);
  useEffect(() => {
    if (!activeConversation?.id) return;
    loadMessages(activeConversation.id);
  }, [activeConversation?.id]);
  useEffect(() => {
    const sendPresence = () => {
      apiFetch('/api/presence/ping', { method: 'POST' });
    };
    sendPresence();
    const t = setInterval(sendPresence, 60000);
    return () => clearInterval(t);
  }, [apiFetch]);

  useLiveUpdates(() => {
    loadConversations();
    if (activeConversation?.id) loadMessages(activeConversation.id);
  }, !!user, ['/api/messages']);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, activeConversation?.id]);

  const searchStudents = useCallback(async (q: string) => {
    setStudentSearch(q);
    const normalizedQuery = q.trim();
    if (!normalizedQuery) {
      setStudentResults([]);
      return;
    }
    const res = await apiFetch(`/api/messages/students/search?q=${encodeURIComponent(normalizedQuery)}`);
    if (!res?.ok) return;
    const data = await res.json();
    setStudentResults(Array.isArray(data) ? data : []);
  }, [apiFetch]);

  const openConversationForStudent = useCallback(async (studentId: number) => {
    const res = await apiFetch('/api/messages/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_id: studentId })
    });
    if (!res?.ok) return;
    const data = await res.json();
    setActiveConversation(data);
    await loadConversations();
    await loadMessages(data.id);
  }, [apiFetch, loadConversations, loadMessages]);

  useEffect(() => {
    const handler = async (event: any) => {
      const studentId = Number(event?.detail?.studentId || 0);
      if (!studentId || !isStaff) return;
      await openConversationForStudent(studentId);
    };
    window.addEventListener('openMessagesWithStudent', handler as EventListener);
    return () => window.removeEventListener('openMessagesWithStudent', handler as EventListener);
  }, [isStaff, openConversationForStudent]);

  const sendMessage = async (text: string, file?: File | null) => {
    if (!activeConversation?.id) return;
    setBusy(true); setError('');
    try {
      let attachment: any = null;
      if (file) {
        const uploaded = await fileUploadAttachment(file);
        const payload = uploaded?.ok ? await uploaded.json() : null;
        if (!uploaded?.ok || !payload?.url) throw new Error(payload?.error || 'تعذر رفع الملف');
        attachment = { attachment_url: payload.url, attachment_name: file.name, attachment_mime: file.type };
      }
      const res = await apiFetch(`/api/messages/conversations/${activeConversation.id}/messages`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: text, ...attachment })
      });
      const data = res ? await res.json() : null;
      if (!res?.ok) throw new Error(data?.error || 'تعذر إرسال الرسالة');
      await loadMessages(activeConversation.id);
      await loadConversations();
    } catch (err: any) {
      setError(err?.message || 'حدث خطأ غير متوقع');
    } finally {
      setBusy(false);
    }
  };

  const deleteMessage = async (id: number) => {
    const res = await apiFetch(`/api/messages/messages/${id}`, { method: 'DELETE' });
    if (res?.ok && activeConversation?.id) loadMessages(activeConversation.id);
  };

  const clearConversation = async () => {
    if (!activeConversation?.id || !window.confirm('هل تريد حذف هذه المحادثة من قائمتك؟')) return;
    const res = await apiFetch(`/api/messages/conversations/${activeConversation.id}`, { method: 'DELETE' });
    if (res?.ok) {
      setMessages([]);
      await loadConversations(false);
    }
  };

  const toggleBlock = async () => {
    if (!isStaff || !activeConversation?.id) return;
    const method = activeConversation.is_blocked ? 'DELETE' : 'POST';
    const body = activeConversation.is_blocked ? undefined : JSON.stringify({ reason: 'تم إيقاف المحادثة مؤقتًا من قبل المدرس' });
    const res = await apiFetch(`/api/messages/conversations/${activeConversation.id}/block`, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body });
    if (res?.ok) {
      await loadMessages(activeConversation.id);
      await loadConversations();
    }
  };

  const emptyState = useMemo(() => isStaff ? 'ابحث عن طالب أو اختر محادثة من القائمة' : 'ستظهر هنا محادثتك مع المدرس', [isStaff]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-3xl font-black text-white">الرسائل</h2>
          <p className="text-slate-300 font-bold mt-2">نظام رسائل مباشر بين الطالب والمدرس مع حالة مشاهدة ومرفقات.</p>
        </div>
        <button onClick={() => { loadConversations(); if (activeConversation?.id) loadMessages(activeConversation.id); }} className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-black text-white"><RefreshCw size={16} /> تحديث</button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-6">
        <div className="rounded-[2rem] border border-white/10 bg-slate-950/70 backdrop-blur-xl overflow-hidden">
          <div className="p-4 border-b border-white/10 space-y-3">
            <div className="relative">
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input value={search} onChange={(e) => { setSearch(e.target.value); }} onKeyDown={(e) => { if (e.key === 'Enter') loadConversations(false); }} placeholder={isStaff ? 'ابحث في المحادثات أو باسم الطالب' : 'بحث'} className="w-full rounded-2xl border border-white/10 bg-white/5 px-10 py-3 text-sm text-white placeholder:text-slate-400" />
            </div>
            {isStaff ? (
              <div className="space-y-2">
                <div className="relative">
                  <User className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input value={studentSearch} onChange={(e) => searchStudents(e.target.value)} placeholder="ابحث عن طالب لبدء محادثة" className="w-full rounded-2xl border border-sky-400/20 bg-sky-500/10 px-10 py-3 text-sm text-white placeholder:text-slate-300" />
                </div>
                {studentSearch && studentResults.length ? <div className="max-h-44 overflow-y-auto space-y-2">{studentResults.map((student: any) => <button key={student.id} onClick={() => openConversationForStudent(student.id)} className="w-full rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-right"><div className="font-black text-white">{student.name}</div><div className="text-xs text-slate-300">{getGradeLabel(student.grade)} · {student.online ? 'متصل الآن' : 'غير متصل'}</div></button>)}</div> : null}
              </div>
            ) : null}
          </div>
          <div className="max-h-[68vh] overflow-y-auto p-3 space-y-2">
            {conversations.length ? conversations.map((item: any) => (
              <button key={item.id} onClick={() => setActiveConversation(item)} className={`w-full rounded-[1.5rem] border p-4 text-right transition-all ${Number(activeConversation?.id) === Number(item.id) ? 'border-sky-400/40 bg-sky-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="text-left text-[11px] text-slate-400">{formatTime(item.last_message_at)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-black text-white truncate">{isStaff ? item.student_name : 'المدرس'}</div>
                      <div className={`w-2.5 h-2.5 rounded-full ${item.student_online ? 'bg-emerald-400' : 'bg-slate-500'}`}></div>
                    </div>
                    {isStaff ? <div className="text-[11px] text-slate-400 mt-1">{getGradeLabel(item.student_grade)}</div> : null}
                    <div className="text-xs text-slate-200 mt-2 line-clamp-2">{item.last_message || 'ابدأ المحادثة الآن'}</div>
                  </div>
                </div>
                {item.unread_count ? <div className="mt-3 inline-flex min-w-6 h-6 items-center justify-center rounded-full bg-sky-500 px-2 text-[11px] font-black text-white">{item.unread_count}</div> : null}
              </button>
            )) : <div className="p-6 text-center text-slate-400 font-bold">لا توجد محادثات بعد</div>}
          </div>
        </div>

        <div className="rounded-[2rem] border border-white/10 bg-slate-950/70 backdrop-blur-xl overflow-hidden min-h-[72vh] flex flex-col">
          {activeConversation ? (
            <>
              <div className="p-4 border-b border-white/10 flex items-center justify-between gap-4 bg-white/5">
                <div>
                  <div className="text-xl font-black text-white">{isStaff ? activeConversation.student_name : 'المدرس'}</div>
                  <div className="text-xs text-slate-300 mt-1">{isStaff ? `${getGradeLabel(activeConversation.student_grade)} · ${activeConversation.student_online ? 'متصل الآن' : 'آخر ظهور ' + formatTime(activeConversation.student_last_seen_at)}` : activeConversation.is_blocked ? 'المحادثة موقوفة من قبل المدرس' : 'محادثة خاصة مع المدرس'}</div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button onClick={clearConversation} className="inline-flex items-center gap-2 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-2 text-xs font-black text-rose-100"><Trash2 size={14} /> حذف الشات</button>
                  {isStaff ? <button onClick={toggleBlock} className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-xs font-black ${activeConversation.is_blocked ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-100' : 'border-amber-400/20 bg-amber-500/10 text-amber-100'}`}>{activeConversation.is_blocked ? <ShieldCheck size={14} /> : <Ban size={14} />}{activeConversation.is_blocked ? 'فك الحظر' : 'حظر الطالب'}</button> : null}
                </div>
              </div>
              {error ? <div className="mx-4 mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-black text-rose-100">{error}</div> : null}
              <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-[linear-gradient(180deg,rgba(15,23,42,0.86),rgba(2,6,23,0.96))]">
                {messages.length ? messages.map((item) => <MessageBubble key={item.id} item={item} canDelete onDelete={deleteMessage} />) : <div className="h-full flex items-center justify-center text-slate-400 font-bold">ابدأ أول رسالة الآن</div>}
              </div>
              <MessageComposer disabled={busy || (!!activeConversation.is_blocked && !isStaff)} onSend={sendMessage} />
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-10 text-center">
              <div>
                <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-[2rem] bg-sky-500/10 text-sky-300"><MessageSquare size={34} /></div>
                <div className="text-2xl font-black text-white">مركز الرسائل</div>
                <div className="mt-3 text-slate-300 font-bold">{emptyState}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
