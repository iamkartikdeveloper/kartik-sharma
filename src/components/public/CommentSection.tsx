'use client';

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { Comment } from '@/types/database';
import { formatDate } from '@/lib/utils/reading-time';
import { isUserAdminOrOwner } from '@/lib/auth-helpers';
import { getCachedValue, setCachedValue, invalidateCachePrefix } from '@/lib/utils/client-cache';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { MessageSquare, Send, CheckCircle2, AlertCircle, Clock, ShieldCheck } from 'lucide-react';

export interface CommentSectionProps {
  tutorialId: string;
}

export function CommentSection({ tutorialId }: CommentSectionProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [content, setContent] = useState('');
  const [honeypot, setHoneypot] = useState(''); // Anti-bot honeypot

  useEffect(() => {
    fetchComments();
  }, [tutorialId]);

  const fetchComments = async () => {
    const cacheKey = `comments:${tutorialId}`;
    const cached = getCachedValue<Comment[]>(cacheKey);
    if (cached) {
      setComments(cached);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('comments')
        .select('id, tutorial_id, author_name, author_email, content, status, created_at')
        .eq('tutorial_id', tutorialId)
        .eq('status', 'approved')
        .order('created_at', { ascending: false });

      if (error) throw error;
      const rows = data || [];
      setCachedValue(cacheKey, rows, 60_000);
      setComments(rows);
    } catch (err) {
      console.error('Error fetching comments:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot) return; // Silent discard for bot submission

    if (!name.trim() || !email.trim() || !content.trim()) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg(null);

      const { error } = await supabase.from('comments').insert([
        {
          tutorial_id: tutorialId,
          author_name: name.trim(),
          author_email: email.trim(),
          content: content.trim(),
          status: 'pending', // Moderation required
        },
      ]);

      if (error) throw error;

      invalidateCachePrefix(`comments:${tutorialId}`);
      setSuccessMsg(true);
      setName('');
      setEmail('');
      setContent('');
    } catch (err: any) {
      console.error('Failed to post comment', err);
      setErrorMsg(err.message || 'Failed to submit comment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 mt-12 pt-8 border-t border-slate-200">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-indigo-600" />
          <h3 className="text-xl font-extrabold text-slate-900">
            Community Comments ({comments.length})
          </h3>
        </div>
      </div>

      {/* New Comment Form */}
      <form onSubmit={handleSubmit} className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
        <h4 className="text-sm font-bold text-slate-900">Leave a question or comment</h4>
        <p className="text-xs text-slate-500">
          Have an implementation question or found a trick? Share below! Comments are moderated to prevent spam.
        </p>

        {/* Hidden Honeypot for Bot Prevention */}
        <input
          type="text"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          className="hidden"
          autoComplete="off"
          tabIndex={-1}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Your Name *"
            placeholder="John Doe"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Your Email * (Kept Private)"
            type="email"
            placeholder="john@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <Textarea
          label="Your Comment *"
          placeholder="Ask a question about this code or share your feedback..."
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
        />

        {errorMsg && (
          <div className="flex items-center gap-2 text-rose-800 text-xs bg-rose-50 p-3 rounded-xl border border-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 text-emerald-800 text-xs bg-emerald-50 p-3 rounded-xl border border-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>Thank you! Your comment has been submitted and will appear once approved by the administrator.</span>
          </div>
        )}

        <div className="flex justify-end">
          <Button type="submit" isLoading={submitting} rightIcon={<Send className="w-4 h-4" />}>
            Post Comment
          </Button>
        </div>
      </form>

      {/* Approved Comments List */}
      <div className="space-y-4">
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="p-4 rounded-xl bg-white border border-slate-200 animate-pulse space-y-2">
                <div className="h-4 bg-slate-100 rounded w-1/4" />
                <div className="h-3 bg-slate-100 rounded w-3/4" />
              </div>
            ))}
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-8 px-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-sm">
            <p>No comments yet. Be the first to share your thoughts!</p>
          </div>
        ) : (
          comments.map((comment) => {
            const isVerifiedAuthor = isUserAdminOrOwner(comment.author_email);
            return (
              <div
                key={comment.id}
                className="p-5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2 transition-colors hover:border-slate-300"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-indigo-500 to-sky-500 text-white font-bold flex items-center justify-center text-xs">
                      {comment.author_name.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-bold text-slate-900">{comment.author_name}</span>
                    {isVerifiedAuthor && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded-full">
                        <ShieldCheck className="w-3 h-3 text-indigo-600" />
                        Verified Author
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="w-3 h-3" />
                    <span>{formatDate(comment.created_at)}</span>
                  </div>
                </div>
                <p className="text-sm text-slate-700 pl-9 leading-relaxed">{comment.content}</p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
