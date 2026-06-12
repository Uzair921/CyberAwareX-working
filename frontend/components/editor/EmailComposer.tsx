'use client';

import { useState, useRef, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { useDropzone } from 'react-dropzone';
import {
  Bold, Italic, Underline, List, ListOrdered, Link as LinkIcon,
  Image as ImageIcon, Paperclip, X, File, Eye, Download,
  Save, Sparkles, Upload, Trash2, Plus, AlignLeft, AlignCenter, AlignRight,
  Mail
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Attachment {
  id: string;
  name: string;
  size: number;
  type: string;
  url?: string;
  file?: File;
}

interface EmailComposerProps {
  initialContent?: string;
  initialSubject?: string;
  onSave: (data: { subject: string; content: string; attachments: Attachment[] }) => void;
  onClose: () => void;
  title?: string;
}

export default function EmailComposer({ 
  initialContent = '', 
  initialSubject = '',
  onSave, 
  onClose,
  title = 'Create Template'
}: EmailComposerProps) {
  const [subject, setSubject] = useState(initialSubject);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [showSignature, setShowSignature] = useState(false);
  const [signature, setSignature] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Image,
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: 'Write your email content here...' })
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        class: 'prose prose-invert max-w-none focus:outline-none min-h-[300px] p-4 bg-[#1F2937] rounded-lg text-white'
      }
    }
  });

  // Handle file upload
  const onDrop = (acceptedFiles: File[]) => {
    acceptedFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        const newAttachment: Attachment = {
          id: Math.random().toString(36).substr(2, 9),
          name: file.name,
          size: file.size,
          type: file.type,
          file: file,
          url: reader.result as string
        };
        setAttachments(prev => [...prev, newAttachment]);
        
        // If it's an image, insert into editor
        if (file.type.startsWith('image/')) {
          editor?.chain().focus().setImage({ src: reader.result as string }).run();
        }
      };
      reader.readAsDataURL(file);
    });
    toast.success(`${acceptedFiles.length} file(s) added`);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    noClick: true,
    noKeyboard: true
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      onDrop(Array.from(e.target.files));
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
    toast.success('Attachment removed');
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return '🖼️';
    if (type.startsWith('video/')) return '🎥';
    if (type.includes('pdf')) return '📄';
    if (type.includes('word') || type.includes('document')) return '📝';
    if (type.includes('excel') || type.includes('sheet')) return '📊';
    if (type.includes('zip') || type.includes('rar') || type.includes('7z')) return '🗜️';
    return '📎';
  };

  const handleSave = () => {
    if (!subject.trim()) {
      toast.error('Please enter a subject');
      return;
    }
    const content = editor?.getHTML() || '';
    if (!content.trim()) {
      toast.error('Please enter email content');
      return;
    }
    onSave({ subject, content, attachments });
  };

  const handleImportEML = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      const subjectMatch = content.match(/Subject: (.+)/i);
      const bodyMatch = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
      
      if (subjectMatch) setSubject(subjectMatch[1]);
      if (bodyMatch && editor) editor.commands.setContent(bodyMatch[1]);
      toast.success('EML file imported successfully');
    };
    reader.readAsText(file);
  };

  // Toolbar buttons
  const ToolbarButton = ({ onClick, active, children }: any) => (
    <button
      onClick={onClick}
      className={`p-2 rounded hover:bg-[#374151] transition-colors ${active ? 'bg-[#3B82F6] text-white' : 'text-[#94A3B8]'}`}
    >
      {children}
    </button>
  );

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 overflow-y-auto" {...getRootProps()}>
      <div className="bg-[#111827] rounded-xl w-full max-w-5xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-[#111827] border-b border-[#334155] p-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Mail className="w-5 h-5 text-[#3B82F6]" />
            <h3 className="text-lg font-semibold text-white">{title}</h3>
          </div>
          <div className="flex gap-2">
            <label className="cursor-pointer p-2 hover:bg-[#1F2937] rounded-lg">
              <Upload className="w-4 h-4 text-[#94A3B8]" />
              <input type="file" accept=".eml" onChange={handleImportEML} className="hidden" />
            </label>
            <button onClick={onClose} className="p-2 hover:bg-[#1F2937] rounded-lg">
              <X className="w-5 h-5 text-[#94A3B8]" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Subject */}
          <div>
            <label className="block text-sm text-[#94A3B8] mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
              placeholder="Enter email subject"
            />
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap gap-1 p-2 bg-[#1F2937] rounded-lg border border-[#334155]">
            <ToolbarButton onClick={() => editor?.chain().focus().toggleBold().run()} active={editor?.isActive('bold')}>
              <Bold className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor?.chain().focus().toggleItalic().run()} active={editor?.isActive('italic')}>
              <Italic className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor?.chain().focus().toggleUnderline().run()} active={editor?.isActive('underline')}>
              <Underline className="w-4 h-4" />
            </ToolbarButton>
            <div className="w-px h-6 bg-[#334155] mx-1" />
            <ToolbarButton onClick={() => editor?.chain().focus().toggleBulletList().run()} active={editor?.isActive('bulletList')}>
              <List className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor?.chain().focus().toggleOrderedList().run()} active={editor?.isActive('orderedList')}>
              <ListOrdered className="w-4 h-4" />
            </ToolbarButton>
            <div className="w-px h-6 bg-[#334155] mx-1" />
            <ToolbarButton onClick={() => {
              const url = window.prompt('Enter URL:');
              if (url) editor?.chain().focus().setLink({ href: url }).run();
            }}>
              <LinkIcon className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton onClick={() => {
              const url = window.prompt('Enter image URL:');
              if (url) editor?.chain().focus().setImage({ src: url }).run();
            }}>
              <ImageIcon className="w-4 h-4" />
            </ToolbarButton>
            <div className="w-px h-6 bg-[#334155] mx-1" />
            <ToolbarButton onClick={() => editor?.chain().focus().setTextAlign('left').run()}>
              <AlignLeft className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor?.chain().focus().setTextAlign('center').run()}>
              <AlignCenter className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton onClick={() => editor?.chain().focus().setTextAlign('right').run()}>
              <AlignRight className="w-4 h-4" />
            </ToolbarButton>
          </div>

          {/* Editor */}
          <div className={`border-2 border-dashed rounded-lg ${isDragActive ? 'border-[#3B82F6] bg-[#1F2937]/50' : 'border-[#334155]'}`}>
            <EditorContent editor={editor} />
          </div>

          {/* Attachments */}
          {attachments.length > 0 && (
            <div className="space-y-2">
              <label className="block text-sm text-[#94A3B8]">Attachments ({attachments.length})</label>
              <div className="grid grid-cols-2 gap-2">
                {attachments.map(att => (
                  <div key={att.id} className="flex items-center justify-between p-2 bg-[#1F2937] rounded-lg">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{getFileIcon(att.type)}</span>
                      <div>
                        <p className="text-sm text-white truncate max-w-[200px]">{att.name}</p>
                        <p className="text-xs text-[#94A3B8]">{formatFileSize(att.size)}</p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      {att.url && (
                        <a href={att.url} download={att.name} className="p-1 hover:bg-[#374151] rounded">
                          <Download className="w-3 h-3 text-[#94A3B8]" />
                        </a>
                      )}
                      <button onClick={() => removeAttachment(att.id)} className="p-1 hover:bg-red-500/20 rounded">
                        <Trash2 className="w-3 h-3 text-red-500" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Drop zone */}
          {isDragActive && (
            <div className="absolute inset-0 bg-[#3B82F6]/20 flex items-center justify-center rounded-lg pointer-events-none">
              <p className="text-white text-lg">Drop files here...</p>
            </div>
          )}

          {/* Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-[#334155]">
            <label className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8] hover:text-white cursor-pointer flex items-center gap-2">
              <Paperclip className="w-4 h-4" />
              Attach Files
              <input type="file" multiple onChange={handleFileSelect} className="hidden" />
            </label>
            <button onClick={() => setShowSignature(!showSignature)} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8] hover:text-white">
              Signature
            </button>
            <button onClick={onClose} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8] hover:text-white">Cancel</button>
            <button onClick={handleSave} className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white hover:bg-[#2563EB]">Save Template</button>
          </div>

          {/* Signature Modal */}
          {showSignature && (
            <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
              <div className="bg-[#111827] rounded-xl w-full max-w-md p-4">
                <h3 className="text-lg font-semibold text-white mb-4">Email Signature</h3>
                <textarea
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  rows={5}
                  className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white"
                  placeholder="Enter your email signature..."
                />
                <div className="flex justify-end gap-3 mt-4">
                  <button onClick={() => setShowSignature(false)} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8]">Cancel</button>
                  <button onClick={() => {
                    if (editor && signature) {
                      editor.chain().focus().insertContent(`<br><br>${signature}`).run();
                    }
                    setShowSignature(false);
                    toast.success('Signature added');
                  }} className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white">Add Signature</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
