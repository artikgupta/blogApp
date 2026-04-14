import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { uploadImageApi } from '../api';

interface PostFormProps {
  initialTitle?: string;
  initialBody?: string;
  initialTags?: string[];
  initialPublished?: boolean;
  onSubmit: (title: string, body: string, tags: string[], published: boolean) => Promise<void>;
  submitLabel: string;
}

export default function PostForm({ initialTitle = '', initialBody = '', initialTags = [], initialPublished = true, onSubmit, submitLabel }: PostFormProps) {
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [tagsText, setTagsText] = useState(initialTags.join(', '));
  const [published, setPublished] = useState(initialPublished);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPreview, setIsPreview] = useState(false);
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    setError(null);
    try {
      const { url } = await uploadImageApi(file);
      const markdownImage = `![${file.name}](${url})\n`;
      setBody(prev => prev + (prev.endsWith('\n') || prev === '' ? '' : '\n') + markdownImage);
    } catch (err: any) {
      setError(err.message || 'Failed to upload image');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const parsedTags = tagsText.split(',').map((t) => t.trim()).filter(Boolean);
      await onSubmit(title, body, parsedTags, published);
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ padding: '1rem 0' }}>
      {error && <div className="error-message" style={{ marginBottom: '1rem' }}>{error}</div>}
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-color)', fontWeight: 500 }}>Title</label>
          <input
            type="text"
            className="input-field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box' }}
          />
        </div>
        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-color)', fontWeight: 500 }}>Tags (comma separated)</label>
          <input
            type="text"
            className="input-field"
            placeholder="e.g. Technology, Updates, Tutorial"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box' }}
          />
        </div>
        <div style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <label style={{ display: 'block', color: 'var(--text-color)', margin: 0, fontWeight: 500 }}>Body</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <input 
                type="file" 
                accept="image/*" 
                ref={fileInputRef} 
                style={{ display: 'none' }} 
                onChange={handleImageUpload} 
              />
              <button 
                type="button" 
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                style={{ background: 'var(--card-border)', border: 'none', color: 'var(--text-color)', padding: '0.4rem 0.8rem', borderRadius: '4px', cursor: 'pointer', fontSize: '0.85rem' }}
              >
                {isUploading ? 'Uploading...' : '🖼️ Insert Image'}
              </button>
              <div>
                <button 
                  type="button" 
                  onClick={() => setIsPreview(false)}
                  style={{ background: 'none', border: 'none', color: !isPreview ? 'var(--text-color)' : 'var(--text-muted)', cursor: 'pointer', marginRight: '0.5rem', fontWeight: !isPreview ? 'bold' : 'normal' }}
                >
                  Write
                </button>
                <button 
                  type="button" 
                  onClick={() => setIsPreview(true)}
                  style={{ background: 'none', border: 'none', color: isPreview ? 'var(--text-color)' : 'var(--text-muted)', cursor: 'pointer', fontWeight: isPreview ? 'bold' : 'normal' }}
                >
                  Preview
                </button>
              </div>
            </div>
          </div>
          {isPreview ? (
            <div className="input-field markdown-body" style={{ minHeight: '200px', padding: '0.75rem', overflowY: 'auto' }}>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{body || '*No content provided*'}</ReactMarkdown>
            </div>
          ) : (
            <textarea
              className="input-field"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              rows={15}
              style={{ width: '100%', padding: '0.75rem', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'monospace' }}
            />
          )}
        </div>
        <div style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <input
            type="checkbox"
            id="published-checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
            style={{ width: '1.2rem', height: '1.2rem', cursor: 'pointer' }}
          />
          <label htmlFor="published-checkbox" style={{ color: 'var(--text-color)', cursor: 'pointer', userSelect: 'none' }}>
            Publish to Feed (Uncheck to save as Draft)
          </label>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button type="submit" className="btn" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : submitLabel}
          </button>
          <button type="button" className="btn" style={{ backgroundColor: 'transparent', color: 'var(--text-color)', border: '1px solid var(--card-border)' }} onClick={() => navigate(-1)} disabled={isSubmitting}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
