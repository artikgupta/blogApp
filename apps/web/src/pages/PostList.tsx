import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchPosts, Post } from '../api';
import { useAuth } from '../contexts/AuthContext';

const getExcerpt = (body: string) => {
  const stripped = body.replace(/[#_*~`\\[\\]]/g, '').trim();
  return stripped.length > 150 ? stripped.substring(0, 150) + '...' : stripped;
};

export default function PostList() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTag = searchParams.get('tag') || '';
  const currentStatus = searchParams.get('status') || 'published';

  useEffect(() => {
    const handler = setTimeout(() => {
      if (search !== searchInput) {
        setSearch(searchInput);
        setPage(1); // reset page on new search
      }
    }, 400);
    return () => clearTimeout(handler);
  }, [searchInput, search]);

  useEffect(() => {
    setLoading(true);
    fetchPosts(page, 5, search, currentTag, currentStatus)
      .then((data) => {
        setPosts(data.posts);
        setTotal(data.total);
        setTotalPages(data.totalPages);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [page, search, currentTag, currentStatus]);

  if (loading) {
    return (
      <div className="loader">
        <p>Loading posts...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error glass">
        <p className="error-message">{error}</p>
        <button className="btn" onClick={() => window.location.reload()}>Try Again</button>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
        <div>
          <h1 className="title">{currentTag ? `Tagged: ${currentTag}` : 'Latest Updates'}</h1>
          <p className="subtitle">{currentTag ? <button onClick={() => setSearchParams({})} className="btn" style={{ padding: '0.2rem 0.6rem', fontSize: '0.8rem', background: 'var(--card-border)', color: 'var(--text-color)' }}>Clear filter</button> : 'Read the newest posts from our blog.'}</p>
        </div>
        {user?.isAdmin && (
          <Link to="/posts/new" className="btn">Write</Link>
        )}
      </div>

      {user?.isAdmin && (
        <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--card-border)', paddingBottom: '0.5rem' }}>
          <button 
            onClick={() => setSearchParams({ status: 'published' })} 
            style={{ background: 'none', border: 'none', color: currentStatus === 'published' ? 'var(--text-color)' : 'var(--text-muted)', fontWeight: currentStatus === 'published' ? 'bold' : 'normal', cursor: 'pointer', padding: '0 0.2rem' }}>
            Published
          </button>
          <button 
            onClick={() => setSearchParams({ status: 'draft' })} 
            style={{ background: 'none', border: 'none', color: currentStatus === 'draft' ? 'var(--text-color)' : 'var(--text-muted)', fontWeight: currentStatus === 'draft' ? 'bold' : 'normal', cursor: 'pointer', padding: '0 0.2rem' }}>
            Drafts
          </button>
          <button 
            onClick={() => setSearchParams({ status: 'all' })} 
            style={{ background: 'none', border: 'none', color: currentStatus === 'all' ? 'var(--text-color)' : 'var(--text-muted)', fontWeight: currentStatus === 'all' ? 'bold' : 'normal', cursor: 'pointer', padding: '0 0.2rem' }}>
            All
          </button>
        </div>
      )}

      <div style={{ marginBottom: '2rem' }}>
        <input 
          type="text" 
          placeholder="Search posts..." 
          className="input-field"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
      </div>
      
      <div className="post-list">
        {posts.length === 0 ? (
          <div className="glass" style={{ padding: '2rem', textAlign: 'center' }}>
            No posts found. check back later!
          </div>
        ) : (
          posts.map((post) => (
            <Link key={post.id} to={`/posts/${post.slug}`} className="post-card" style={{ opacity: post.published ? 1 : 0.6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <h2 className="post-title">{post.title}</h2>
                {!post.published && <span style={{ background: 'var(--card-border)', color: 'var(--text-muted)', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>DRAFT</span>}
              </div>
              <div className="post-date">
                {new Date(post.created_at).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </div>
              <p className="post-excerpt">{getExcerpt(post.body)}</p>
              {post.tags && post.tags.length > 0 && (
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
                   {post.tags.map(t => (
                     <span 
                       key={t}
                       onClick={(e) => { e.preventDefault(); setSearchParams({ tag: t }); }}
                       style={{ background: 'var(--card-border)', color: 'var(--text-color)', padding: '0.3rem 0.8rem', borderRadius: '999px', fontSize: '0.8rem', cursor: 'pointer' }}
                     >
                       {t}
                     </span>
                   ))}
                </div>
              )}
            </Link>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginTop: '3rem' }}>
          <button 
            className="btn" 
            disabled={page === 1} 
            onClick={() => setPage(page - 1)}
            style={{ opacity: page === 1 ? 0.5 : 1, cursor: page === 1 ? 'not-allowed' : 'pointer' }}
          >
            Previous
          </button>
          <span style={{ display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }}>
            Page {page} of {totalPages} ({total} posts)
          </span>
          <button 
            className="btn" 
            disabled={page === totalPages} 
            onClick={() => setPage(page + 1)}
            style={{ opacity: page === totalPages ? 0.5 : 1, cursor: page === totalPages ? 'not-allowed' : 'pointer' }}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
