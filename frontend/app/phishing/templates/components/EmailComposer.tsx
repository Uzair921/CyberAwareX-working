'use client';

import { useState, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import {
  X, Paperclip, FolderOpen, Save, Eye, Upload,
  File, Trash2, Minimize2, Maximize2, Image as ImageIcon,
  FileText, FileArchive, FileVideo, FileAudio, FileCode,
  Download, Eye as PreviewIcon
} from 'lucide-react';
import toast from 'react-hot-toast';

// Dynamically import ReactQuill
const ReactQuill = dynamic(() => import('react-quill'), {
  ssr: false,
  loading: () => <div className="h-[400px] bg-[#0f172a] rounded animate-pulse"></div>
});

import 'react-quill/dist/quill.snow.css';

interface Attachment {
  id: string;
  name: string;
  size: number;
  type: string;
  data?: string;
  file?: File;
  preview?: string;
}

interface EmailComposerProps {
  initialData?: {
    id?: string;
    name?: string;
    subject?: string;
    content?: string;
    from_name?: string;
    from_email?: string;
    attachments?: Attachment[];
  };
  onSave: (data: any) => void;
  onCancel: () => void;
  mode?: 'create' | 'edit';
}

// Pre-built signatures
const PREBUILT_SIGNATURES = [
  {
    id: 'sig1',
    name: 'Professional',
    html: `<div style="border-top: 2px solid #3b82f6; padding-top: 10px; margin-top: 20px; font-family: Arial, sans-serif;">
      <p style="font-weight: bold; color: #1e293b; margin: 2px 0;">{{name}}</p>
      <p style="color: #64748b; margin: 2px 0;">{{title}}</p>
      <p style="color: #64748b; margin: 2px 0;">{{company}}</p>
      <p style="color: #3b82f6; margin: 2px 0;">📧 {{email}}</p>
      <p style="color: #3b82f6; margin: 2px 0;">📱 {{phone}}</p>
      <p style="color: #64748b; margin: 2px 0; font-size: 12px;">{{website}}</p>
    </div>`
  },
  {
    id: 'sig2',
    name: 'Minimal',
    html: `<div style="border-top: 1px solid #e2e8f0; padding-top: 8px; margin-top: 20px; font-family: Arial, sans-serif;">
      <p style="margin: 2px 0; color: #1e293b;"><strong>{{name}}</strong></p>
      <p style="margin: 2px 0; color: #64748b; font-size: 14px;">{{title}} | {{company}}</p>
      <p style="margin: 2px 0; color: #3b82f6; font-size: 12px;">{{email}} | {{phone}}</p>
    </div>`
  },
  {
    id: 'sig3',
    name: 'Corporate',
    html: `<div style="background: #f8fafc; border-left: 4px solid #3b82f6; padding: 12px; margin-top: 20px; font-family: Arial, sans-serif; border-radius: 4px;">
      <p style="margin: 2px 0; font-weight: bold; color: #1e293b;">{{name}}</p>
      <p style="margin: 2px 0; color: #475569;">{{title}}</p>
      <p style="margin: 2px 0; color: #475569;">{{company}}</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 6px 0;">
      <p style="margin: 2px 0; color: #3b82f6; font-size: 13px;">{{email}} | {{phone}}</p>
      <p style="margin: 2px 0; color: #94a3b8; font-size: 12px;">{{website}}</p>
    </div>`
  }
];

// Quill modules configuration
const modules = {
  toolbar: [
    [{ 'header': [1, 2, 3, 4, 5, 6, false] }],
    ['bold', 'italic', 'underline', 'strike'],
    ['blockquote', 'code-block'],
    [{ 'list': 'ordered'}, { 'list': 'bullet' }],
    [{ 'indent': '-1'}, { 'indent': '+1' }],
    [{ 'align': [] }],
    ['link', 'image', 'video'],
    ['clean']
  ],
  clipboard: {
    matchVisual: false,
  }
};

const formats = [
  'header',
  'bold', 'italic', 'underline', 'strike',
  'blockquote', 'code-block',
  'list', 'bullet', 'indent',
  'align',
  'link', 'image', 'video'
];

// Get file icon based on type
const getFileIcon = (type: string) => {
  if (!type) return File;
  if (type.startsWith('image/')) return ImageIcon;
  if (type.startsWith('video/')) return FileVideo;
  if (type.startsWith('audio/')) return FileAudio;
  if (type.includes('pdf') || type.includes('document') || type.includes('text')) return FileText;
  if (type.includes('zip') || type.includes('rar') || type.includes('archive')) return FileArchive;
  if (type.includes('javascript') || type.includes('json') || type.includes('html')) return FileCode;
  return File;
};

export default function EmailComposer({
  initialData = {},
  onSave,
  onCancel,
  mode = 'create'
}: EmailComposerProps) {
  const [templateName, setTemplateName] = useState(initialData.name || '');
  const [subject, setSubject] = useState(initialData.subject || '');
  const [content, setContent] = useState(initialData.content || '');
  const [attachments, setAttachments] = useState<Attachment[]>(initialData.attachments || []);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSignature, setShowSignature] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(null);
  const [signatureName, setSignatureName] = useState('');
  const [signatureTitle, setSignatureTitle] = useState('');
  const [signatureCompany, setSignatureCompany] = useState('');
  const [signatureEmail, setSignatureEmail] = useState('');
  const [signaturePhone, setSignaturePhone] = useState('');
  const [signatureWebsite, setSignatureWebsite] = useState('');
  const [signatureLogo, setSignatureLogo] = useState('');
  const [selectedPrebuilt, setSelectedPrebuilt] = useState('');
  const [quillReady, setQuillReady] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const emlInputRef = useRef<HTMLInputElement>(null);
  const signatureImageRef = useRef<HTMLInputElement>(null);

  // Load signature from localStorage
  useEffect(() => {
    const savedSignatureData = localStorage.getItem('signature_data');
    if (savedSignatureData) {
      try {
        const data = JSON.parse(savedSignatureData);
        setSignatureName(data.name || '');
        setSignatureTitle(data.title || '');
        setSignatureCompany(data.company || '');
        setSignatureEmail(data.email || '');
        setSignaturePhone(data.phone || '');
        setSignatureWebsite(data.website || '');
        setSignatureLogo(data.logo || '');
      } catch (e) {}
    }
    setQuillReady(true);
  }, []);

  // Generate signature HTML
  const generateSignature = () => {
    let sigHtml = '';
    
    if (selectedPrebuilt) {
      const prebuilt = PREBUILT_SIGNATURES.find(s => s.id === selectedPrebuilt);
      if (prebuilt) {
        sigHtml = prebuilt.html
          .replace(/{{name}}/g, signatureName || 'Your Name')
          .replace(/{{title}}/g, signatureTitle || 'Your Title')
          .replace(/{{company}}/g, signatureCompany || 'Your Company')
          .replace(/{{email}}/g, signatureEmail || 'your@email.com')
          .replace(/{{phone}}/g, signaturePhone || '+92 300 0000000')
          .replace(/{{website}}/g, signatureWebsite || 'www.yourcompany.com')
          .replace(/{{logo}}/g, signatureLogo || '');
      }
    } else {
      sigHtml = `<div style="border-top: 2px solid #3b82f6; padding-top: 10px; margin-top: 20px; font-family: Arial, sans-serif;">`;
      if (signatureName) sigHtml += `<p style="font-weight: bold; color: #1e293b; margin: 2px 0;">${signatureName}</p>`;
      if (signatureTitle) sigHtml += `<p style="color: #64748b; margin: 2px 0;">${signatureTitle}</p>`;
      if (signatureCompany) sigHtml += `<p style="color: #64748b; margin: 2px 0;">${signatureCompany}</p>`;
      if (signatureEmail) sigHtml += `<p style="color: #3b82f6; margin: 2px 0;">📧 ${signatureEmail}</p>`;
      if (signaturePhone) sigHtml += `<p style="color: #3b82f6; margin: 2px 0;">📱 ${signaturePhone}</p>`;
      if (signatureWebsite) sigHtml += `<p style="color: #64748b; margin: 2px 0; font-size: 12px;">${signatureWebsite}</p>`;
      if (signatureLogo) sigHtml += `<img src="${signatureLogo}" style="max-height: 50px; margin-top: 6px;" alt="Logo" />`;
      sigHtml += `</div>`;
    }
    return sigHtml;
  };

  // Insert signature into email body
  const insertSignature = () => {
    const sigHtml = generateSignature();
    if (sigHtml) {
      setContent(content + sigHtml);
      localStorage.setItem('email_signature', sigHtml);
      toast.success('✅ Signature inserted into email');
    } else {
      toast.error('Please fill in signature fields');
    }
  };

  // Handle signature logo upload
  const handleSignatureLogoUpload = (files: FileList | null) => {
    if (!files) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      setSignatureLogo(e.target?.result as string);
      toast.success('Logo uploaded');
    };
    reader.readAsDataURL(file);
  };

  // Handle file upload for attachments
  const handleFileUpload = (files: FileList | null) => {
    if (!files) return;
    
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const fileData = e.target?.result as string;
        const attachment: Attachment = {
          id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
          name: file.name,
          size: file.size,
          type: file.type,
          file: file,
          data: fileData,
          preview: file.type.startsWith('image/') ? fileData : undefined
        };
        setAttachments(prev => [...prev, attachment]);
        toast.success(`${file.name} uploaded`);
      };
      reader.readAsDataURL(file);
    });
  };

  // Handle folder upload
  const handleFolderUpload = (files: FileList | null) => {
    if (!files) return;
    handleFileUpload(files);
  };

  // Handle EML file import
  const handleEmlImport = (files: FileList | null) => {
    if (!files) return;
    const file = files[0];
    if (!file.name.endsWith('.eml')) {
      toast.error('Please select a valid .eml file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const emlContent = e.target?.result as string;
        const parsed = parseEml(emlContent);
        if (parsed) {
          setSubject(parsed.subject || subject);
          setContent(parsed.body || content);
          toast.success('EML file imported successfully');
        }
      } catch (error) {
        toast.error('Failed to parse EML file');
      }
    };
    reader.readAsText(file);
  };

  // Parse EML file
  const parseEml = (emlContent: string) => {
    try {
      const lines = emlContent.split('\n');
      let subject = '';
      let body = '';
      let inBody = false;

      for (const line of lines) {
        if (line.startsWith('Subject:')) {
          subject = line.replace('Subject:', '').trim();
        } else if (line.trim() === '') {
          inBody = true;
          continue;
        } else if (inBody) {
          body += line + '\n';
        }
      }
      return { subject, body, attachments: [] };
    } catch (error) {
      return null;
    }
  };

  // Remove attachment
  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
    toast.success('Attachment removed');
  };

  // Format file size
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Save signature data
  const saveSignatureData = () => {
    const data = {
      name: signatureName,
      title: signatureTitle,
      company: signatureCompany,
      email: signatureEmail,
      phone: signaturePhone,
      website: signatureWebsite,
      logo: signatureLogo
    };
    localStorage.setItem('signature_data', JSON.stringify(data));
    toast.success('Signature saved');
  };

  // Handle submit
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!templateName.trim()) {
      toast.error('Template name is required');
      return;
    }
    if (!subject.trim()) {
      toast.error('Subject is required');
      return;
    }
    if (!content.trim()) {
      toast.error('Content is required');
      return;
    }

    onSave({
      name: templateName,
      subject: subject,
      content: content,
      attachments: attachments
    });
  };

  // Handle attachment preview
  const handlePreviewAttachment = (attachment: Attachment) => {
    setPreviewAttachment(attachment);
  };

  // Handle download attachment
  const handleDownloadAttachment = (attachment: Attachment) => {
    if (attachment.data) {
      const link = document.createElement('a');
      link.href = attachment.data;
      link.download = attachment.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(`Downloading ${attachment.name}`);
    } else {
      toast.error('File data not available');
    }
  };

  // Clean content - remove template name if it appears at start
  const cleanContent = (html: string) => {
    if (!html) return '';
    let cleaned = html;
    const namePattern = new RegExp(`<h[1-6][^>]*>\\s*${templateName}\\s*</h[1-6]>`, 'gi');
    cleaned = cleaned.replace(namePattern, '');
    const divPattern = new RegExp(`<div[^>]*>\\s*${templateName}\\s*</div>`, 'gi');
    cleaned = cleaned.replace(divPattern, '');
    cleaned = cleaned.trim();
    return cleaned;
  };

  return (
    <div className={`fixed inset-0 bg-black/90 flex items-center justify-center z-50 ${isFullscreen ? 'p-0' : 'p-4'}`}>
      <div className={`bg-[#1e293b] rounded-xl border border-[#334155] ${isFullscreen ? 'w-full h-full rounded-none' : 'w-full max-w-6xl max-h-[95vh]'} flex flex-col`}>
        {/* Header */}
        <div className="flex items-center justify-between p-3 border-b border-[#334155] flex-shrink-0 bg-[#0f172a]">
          <h2 className="text-lg font-bold text-white">
            {mode === 'create' ? '✏️ Create New Template' : '✏️ Edit Template'}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-1.5 hover:bg-[#1e293b] rounded-lg transition-colors text-[#64748b] hover:text-white"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 hover:bg-[#1e293b] rounded-lg transition-colors text-[#64748b] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Form - Scrollable content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-3 bg-[#1e293b]">
          <div className="space-y-3">
            {/* EML Import */}
            <div className="flex items-center gap-2 bg-[#0f172a] p-2 rounded-lg border border-[#334155] flex-wrap">
              <span className="text-white text-xs font-medium">📧 Import EML:</span>
              <button
                type="button"
                onClick={() => emlInputRef.current?.click()}
                className="flex items-center gap-1 px-3 py-1 bg-[#8b5cf6] text-white rounded-lg hover:bg-[#7c3aed] text-xs transition-colors"
              >
                <Upload className="w-3 h-3" /> Choose .EML
              </button>
              <input
                ref={emlInputRef}
                type="file"
                accept=".eml"
                className="hidden"
                onChange={(e) => handleEmlImport(e.target.files)}
              />
              <span className="text-[#64748b] text-[10px]">Import complete email templates</span>
            </div>

            {/* Template Name */}
            <div>
              <label className="text-white text-xs font-medium block mb-0.5">
                Template Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Enter template name..."
                className="w-full px-3 py-1.5 bg-[#0f172a] border border-[#334155] rounded-lg text-white text-sm focus:outline-none focus:border-[#3b82f6]"
              />
            </div>

            {/* Subject */}
            <div>
              <label className="text-white text-xs font-medium block mb-0.5">
                Subject <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter email subject..."
                className="w-full px-3 py-1.5 bg-[#0f172a] border border-[#334155] rounded-lg text-white text-sm focus:outline-none focus:border-[#3b82f6]"
              />
            </div>

            {/* Email Body - WYSIWYG Editor - INCREASED HEIGHT */}
            <div className="border border-[#334155] rounded-lg overflow-hidden bg-[#0f172a]">
              <div className="bg-[#0f172a] px-3 py-1 border-b border-[#334155]">
                <span className="text-[#64748b] text-xs">📝 Email Content</span>
              </div>
              <div className="bg-[#0f172a] min-h-[400px]">
                {quillReady && (
                  <ReactQuill
                    theme="snow"
                    value={cleanContent(content)}
                    onChange={setContent}
                    modules={modules}
                    formats={formats}
                    placeholder="Write your email content here... (Paste images directly)"
                    className="h-[400px] text-white"
                  />
                )}
              </div>
            </div>

            {/* Signature Section - WITHOUT PREVIEW */}
            <div className="border border-[#334155] rounded-lg p-3 bg-[#0f172a]">
              <div className="flex justify-between items-center mb-2">
                <label className="text-white text-xs font-medium">✍️ Email Signature</label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowSignature(!showSignature)}
                    className="px-2 py-1 bg-[#8b5cf6] text-white rounded-lg hover:bg-[#7c3aed] text-xs transition-colors"
                  >
                    {showSignature ? 'Hide' : 'Show'} Signature
                  </button>
                  <button
                    type="button"
                    onClick={insertSignature}
                    className="px-2 py-1 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] text-xs transition-colors"
                  >
                    📝 Insert
                  </button>
                </div>
              </div>
              
              {showSignature && (
                <>
                  <div className="mb-2">
                    <label className="text-[#64748b] text-[10px] block mb-0.5">Pre-built Templates</label>
                    <div className="flex gap-1.5 flex-wrap">
                      {PREBUILT_SIGNATURES.map((sig) => (
                        <button
                          key={sig.id}
                          type="button"
                          onClick={() => setSelectedPrebuilt(sig.id)}
                          className={`px-2 py-0.5 rounded-lg text-xs transition-colors ${
                            selectedPrebuilt === sig.id 
                              ? 'bg-[#3b82f6] text-white' 
                              : 'bg-[#1e293b] text-[#64748b] hover:text-white'
                          }`}
                        >
                          {sig.name}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setSelectedPrebuilt('')}
                        className={`px-2 py-0.5 rounded-lg text-xs transition-colors ${
                          selectedPrebuilt === '' 
                            ? 'bg-[#3b82f6] text-white' 
                            : 'bg-[#1e293b] text-[#64748b] hover:text-white'
                        }`}
                      >
                        Custom
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[#64748b] text-[10px] block mb-0.5">Name</label>
                      <input
                        type="text"
                        value={signatureName}
                        onChange={(e) => setSignatureName(e.target.value)}
                        className="w-full px-2 py-0.5 bg-[#1e293b] border border-[#334155] rounded text-white text-xs"
                        placeholder="Your Name"
                      />
                    </div>
                    <div>
                      <label className="text-[#64748b] text-[10px] block mb-0.5">Title</label>
                      <input
                        type="text"
                        value={signatureTitle}
                        onChange={(e) => setSignatureTitle(e.target.value)}
                        className="w-full px-2 py-0.5 bg-[#1e293b] border border-[#334155] rounded text-white text-xs"
                        placeholder="Your Title"
                      />
                    </div>
                    <div>
                      <label className="text-[#64748b] text-[10px] block mb-0.5">Company</label>
                      <input
                        type="text"
                        value={signatureCompany}
                        onChange={(e) => setSignatureCompany(e.target.value)}
                        className="w-full px-2 py-0.5 bg-[#1e293b] border border-[#334155] rounded text-white text-xs"
                        placeholder="Company"
                      />
                    </div>
                    <div>
                      <label className="text-[#64748b] text-[10px] block mb-0.5">Email</label>
                      <input
                        type="email"
                        value={signatureEmail}
                        onChange={(e) => setSignatureEmail(e.target.value)}
                        className="w-full px-2 py-0.5 bg-[#1e293b] border border-[#334155] rounded text-white text-xs"
                        placeholder="email@domain.com"
                      />
                    </div>
                    <div>
                      <label className="text-[#64748b] text-[10px] block mb-0.5">Phone</label>
                      <input
                        type="text"
                        value={signaturePhone}
                        onChange={(e) => setSignaturePhone(e.target.value)}
                        className="w-full px-2 py-0.5 bg-[#1e293b] border border-[#334155] rounded text-white text-xs"
                        placeholder="+92 300 0000000"
                      />
                    </div>
                    <div>
                      <label className="text-[#64748b] text-[10px] block mb-0.5">Website</label>
                      <input
                        type="text"
                        value={signatureWebsite}
                        onChange={(e) => setSignatureWebsite(e.target.value)}
                        className="w-full px-2 py-0.5 bg-[#1e293b] border border-[#334155] rounded text-white text-xs"
                        placeholder="www.domain.com"
                      />
                    </div>
                  </div>
                  <div className="mt-2">
                    <label className="text-[#64748b] text-[10px] block mb-0.5">Logo</label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => signatureImageRef.current?.click()}
                        className="px-2 py-0.5 bg-[#1e293b] border border-[#334155] rounded text-white text-xs hover:border-[#3b82f6] transition-colors"
                      >
                        Upload
                      </button>
                      <input
                        ref={signatureImageRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleSignatureLogoUpload(e.target.files)}
                      />
                      {signatureLogo && (
                        <div className="flex items-center gap-1">
                          <img src={signatureLogo} alt="Logo" className="h-6 object-contain" />
                          <button
                            type="button"
                            onClick={() => setSignatureLogo('')}
                            className="text-red-500 hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  {/* REMOVED PREVIEW SECTION */}
                </>
              )}
            </div>

            {/* Attachments Section */}
            <div className="border border-[#334155] rounded-lg p-3 bg-[#0f172a]">
              <div className="flex items-center justify-between mb-2">
                <label className="text-white text-xs font-medium">📎 Attachments ({attachments.length})</label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1 px-2 py-1 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] text-xs transition-colors"
                  >
                    <Paperclip className="w-3 h-3" /> Add Files
                  </button>
                  <button
                    type="button"
                    onClick={() => folderInputRef.current?.click()}
                    className="flex items-center gap-1 px-2 py-1 bg-[#10b981] text-white rounded-lg hover:bg-[#059669] text-xs transition-colors"
                  >
                    <FolderOpen className="w-3 h-3" /> Folder
                  </button>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files)}
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                webkitdirectory
                className="hidden"
                onChange={(e) => handleFolderUpload(e.target.files)}
              />

              {attachments.length > 0 && (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {attachments.map((att) => {
                    const FileIcon = getFileIcon(att.type);
                    return (
                      <div key={att.id} className="flex items-center justify-between bg-[#1e293b] p-2 rounded-lg hover:bg-[#2d3748] transition-colors border border-[#334155]">
                        <div 
                          className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer"
                          onClick={() => handlePreviewAttachment(att)}
                          title="Click to preview"
                        >
                          {att.preview ? (
                            <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-[#0f172a] border border-[#334155] relative">
                              <img 
                                src={att.preview} 
                                alt={att.name} 
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  const parent = e.currentTarget.parentElement;
                                  if (parent) {
                                    parent.innerHTML = `<div class="w-full h-full flex items-center justify-center bg-[#0f172a]">
                                      <svg class="w-5 h-5 text-[#64748b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                                      </svg>
                                    </div>`;
                                  }
                                }}
                              />
                              <div className="absolute bottom-0 right-0 bg-black/70 text-white text-[6px] px-1 py-0.5 rounded-tl flex items-center gap-0.5">
                                <PreviewIcon className="w-2 h-2" />
                              </div>
                            </div>
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-[#0f172a] flex items-center justify-center flex-shrink-0 border border-[#334155]">
                              <FileIcon className="w-5 h-5 text-[#64748b]" />
                            </div>
                          )}
                          
                          <div className="flex-1 min-w-0">
                            <p className="text-white text-xs truncate font-medium">{att.name}</p>
                            <div className="flex items-center gap-2 text-[10px] text-[#64748b]">
                              <span>{formatFileSize(att.size)}</span>
                              <span>•</span>
                              <span className="capitalize truncate">{att.type?.split('/')[0] || 'file'}</span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handlePreviewAttachment(att)}
                            className="p-1 hover:bg-[#3b82f6]/20 rounded text-[#64748b] hover:text-[#3b82f6] transition-colors"
                            title="Preview"
                          >
                            <PreviewIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadAttachment(att)}
                            className="p-1 hover:bg-[#10b981]/20 rounded text-[#64748b] hover:text-[#10b981] transition-colors"
                            title="Download"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeAttachment(att.id)}
                            className="p-1 hover:bg-red-500/20 rounded text-[#64748b] hover:text-red-400 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {attachments.length === 0 && (
                <div className="text-center py-4 text-[#64748b] text-xs">
                  <p>📭 No attachments yet</p>
                  <p className="text-[10px] mt-0.5">Upload files or paste images directly into the editor</p>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-[#334155]">
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 bg-[#334155] text-white rounded-lg hover:bg-[#475569] text-sm transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] text-sm transition-colors flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              {mode === 'create' ? 'Create Template' : 'Update Template'}
            </button>
          </div>
        </form>
      </div>

      {/* Attachment Preview Modal */}
      {previewAttachment && (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-[60] p-4">
          <div className="bg-[#1e293b] rounded-xl border border-[#334155] w-full max-w-4xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-3 border-b border-[#334155]">
              <div className="flex items-center gap-2">
                <h3 className="text-white font-medium text-sm">{previewAttachment.name}</h3>
                <span className="text-xs text-[#64748b]">{formatFileSize(previewAttachment.size)}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleDownloadAttachment(previewAttachment)}
                  className="p-1.5 hover:bg-[#1e293b] rounded-lg text-[#64748b] hover:text-white transition-colors"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPreviewAttachment(null)}
                  className="p-1.5 hover:bg-[#1e293b] rounded-lg text-[#64748b] hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            <div className="flex-1 overflow-auto p-4 bg-[#0f172a]">
              {previewAttachment.preview ? (
                <div className="flex items-center justify-center min-h-[300px]">
                  <img 
                    src={previewAttachment.preview} 
                    alt={previewAttachment.name}
                    className="max-w-full max-h-[70vh] object-contain rounded-lg"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center min-h-[300px] text-[#64748b]">
                  <File className="w-16 h-16 mb-3" />
                  <p className="text-lg font-medium text-white">{previewAttachment.name}</p>
                  <p className="text-sm">Preview not available for this file type</p>
                  <button
                    onClick={() => handleDownloadAttachment(previewAttachment)}
                    className="mt-3 px-4 py-2 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] transition-colors flex items-center gap-2 text-sm"
                  >
                    <Download className="w-4 h-4" /> Download File
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
