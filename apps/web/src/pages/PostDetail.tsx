import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { fetchPost, deletePostApi, Post } from '../api';
import { useAuth } from '../contexts/AuthContext';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function PostDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  useEffect(() => {
    if (!slug) return;
    fetchPost(slug)
      .then(setPost)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleDelete = async () => {
    if (!post || !window.confirm('Are you sure you want to delete this post?')) return;
    try {
      await deletePostApi(post.id);
      navigate('/');
    } catch (err: any) {
      alert(err.message || 'Failed to delete post');
    }
  };

  if (loading) {
    return (
      <div className="loader">
        <p>Loading post...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error glass">
        <p className="error-message">
          {error === 'Post not found' ? 'Sorry, this post could not be found.' : error}
        </p>
        <Link to="/" className="btn">Back to Home</Link>
      </div>
    );
  }

  if (!post) return null;

  return (
    <article>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <Link to="/" className="back-link" style={{ marginBottom: 0 }}></Link>
        {user?.isAdmin && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Link to={`/posts/${post.slug}/edit`} className="btn" style={{ padding: '0.4rem 1rem', background: 'var(--card-border)', color: 'var(--text-color)' }}>Edit</Link>
            <button onClick={handleDelete} className="btn" style={{ padding: '0.4rem 1rem', background: 'transparent', color: '#c9302c', border: '1px solid #c9302c' }}>Delete</button>
          </div>
        )}
      </div>
      <div className="post-detail-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <h1 className="post-detail-title" style={{ margin: 0 }}>{post.title}</h1>
          {!post.published && <span style={{ background: 'var(--card-border)', color: 'var(--text-muted)', padding: '0.3rem 0.6rem', borderRadius: '4px', fontSize: '0.85rem', fontWeight: 'bold' }}>DRAFT</span>}
        </div>
        <div className="post-date">
          Published on {new Date(post.created_at).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
        </div>
        {post.tags && post.tags.length > 0 && (
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
             {post.tags.map(t => (
               <Link 
                 key={t}
                 to={`/?tag=${t}`}
                 style={{ background: 'var(--card-border)', color: 'var(--text-color)', padding: '0.4rem 1rem', borderRadius: '999px', fontSize: '0.9rem', textDecoration: 'none' }}
               >
                 {t}
               </Link>
             ))}
          </div>
        )}
      </div>
      <div className="post-body markdown-body">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.body}</ReactMarkdown>
      </div>
    </article>
  );
}
