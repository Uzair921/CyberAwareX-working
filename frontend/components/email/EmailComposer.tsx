'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Mail, X, Eye, Paperclip, Trash2 } from 'lucide-react';

// Dynamically import TipTap to avoid SSR issues
const EditorComponent = dynamic(
  () => import('./EditorComponent'),
  { ssr: false, loading: () => <div className="min-h-[200px] bg-[#1F2937] rounded-lg p-4 text-[#94A3B8]">Loading editor...</div> }
);

interface Attachment {
  id: string;
  name: string;
  size: number;
  type: string;
}

interface EmailComposerProps {
  initialSubject?: string;
  initialContent?: string;
  initialSenderName?: string;
  initialSenderEmail?: string;
  onSave: (data: {
    subject: string;
    content: string;
    senderName: string;
    senderEmail: string;
    attachments: Attachment[];
  }) => void;
  onClose: () => void;
  title?: string;
}

export default function EmailComposer({
  initialSubject = '',
  initialContent = '',
  initialSenderName = '',
  initialSenderEmail = '',
  onSave,
  onClose,
  title = 'Email Composer'
}: EmailComposerProps) {
  const [subject, setSubject] = useState(initialSubject);
  const [senderName, setSenderName] = useState(initialSenderName || 'IT Security Team');
  const [senderEmail, setSenderEmail] = useState(initialSenderEmail || 'security@company.com');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [content, setContent] = useState(initialContent || '<p>Dear {{user_name}},</p><p></p><p>Best regards,<br>Security Team</p>');
  const [showPreview, setShowPreview] = useState(false);

  const handleContentChange = (newContent: string) => {
    setContent(newContent);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const newAttachments = Array.from(files).map(file => ({
        id: Math.random().toString(36).substr(2, 9),
        name: file.name,
        size: file.size,
        type: file.type
      }));
      setAttachments([...attachments, ...newAttachments]);
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments(attachments.filter(a => a.id !== id));
  };

  const handleSave = () => {
    if (!subject.trim()) {
      alert('Please enter a subject');
      return;
    }
    if (!content.trim() || content === '<p></p>') {
      alert('Please enter email content');
      return;
    }
    onSave({
      subject,
      content,
      senderName,
      senderEmail,
      attachments
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-[#111827] rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-[#111827] border-b border-[#334155] p-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Mail className="w-5 h-5 text-[#3B82F6]" />
            <h3 className="text-lg font-semibold text-white">{title}</h3>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-[#1F2937] rounded-lg">
            <X className="w-5 h-5 text-[#94A3B8]" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Sender Info */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">From Name</label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white text-sm"
                placeholder="Display Name"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">From Email</label>
              <input
                type="email"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white text-sm"
                placeholder="sender@domain.com"
              />
            </div>
          </div>

          {/* Subject */}
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white text-sm"
              placeholder="Email subject line..."
            />
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap gap-1 p-2 bg-[#1F2937] rounded-lg border border-[#334155]">
            <button
              type="button"
              onClick={() => setShowPreview(!showPreview)}
              className={`p-2 rounded hover:bg-[#374151] transition-colors ${showPreview ? 'bg-[#3B82F6] text-white' : 'text-[#94A3B8]'}`}
            >
              <Eye className="w-4 h-4" />
            </button>
          </div>

          {/* Editor */}
          {!showPreview ? (
            <EditorComponent 
              initialContent={content} 
              onChange={handleContentChange}
            />
          ) : (
            <div className="bg-[#1F2937] rounded-lg p-4 min-h-[200px]">
              <div className="mb-3 pb-2 border-b border-[#334155]">
                <p className="text-xs text-[#94A3B8]">From: {senderName} &lt;{senderEmail}&gt;</p>
                <p className="text-xs text-[#94A3B8] mt-1">Subject: {subject || '(no subject)'}</p>
              </div>
              <div className="text-white prose prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: content }} />
              {attachments.length > 0 && (
                <div className="mt-3 pt-2 border-t border-[#334155]">
                  <p className="text-xs text-[#94A3B8]">Attachments: {attachments.map(a => a.name).join(', ')}</p>
                </div>
              )}
            </div>
          )}

          {/* Attachments */}
          {attachments.length > 0 && (
            <div className="space-y-2">
              <label className="block text-xs text-[#94A3B8]">Attachments ({attachments.length})</label>
              <div className="grid grid-cols-2 gap-2">
                {attachments.map(att => (
                  <div key={att.id} className="flex items-center justify-between p-2 bg-[#1F2937] rounded-lg">
                    <div className="flex items-center gap-2">
                      <Paperclip className="w-4 h-4 text-[#94A3B8]" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white truncate">{att.name}</p>
                        <p className="text-xs text-[#94A3B8]">{formatFileSize(att.size)}</p>
                      </div>
                    </div>
                    <button onClick={() => removeAttachment(att.id)} className="p-1 hover:bg-red-500/20 rounded">
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-[#334155]">
            <label className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8] hover:text-white cursor-pointer flex items-center gap-2 transition-colors">
              <Paperclip className="w-4 h-4" />
              Attach Files
              <input type="file" multiple onChange={handleFileSelect} className="hidden" />
            </label>
            <button onClick={onClose} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8] hover:text-white transition-colors">
              Cancel
            </button>
            <button onClick={handleSave} className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white hover:bg-[#2563EB] transition-colors">
              Save Template
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
