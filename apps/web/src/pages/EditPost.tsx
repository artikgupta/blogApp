import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchPost, updatePostApi, Post } from '../api';
import PostForm from '../components/PostForm';

export default function EditPost() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    fetchPost(slug)
      .then(setPost)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleUpdate = async (title: string, body: string, tags: string[], published: boolean) => {
    if (!post) return;
    await updatePostApi(post.id, title, body, tags, published);
    navigate(`/posts/${post.slug}`);
  };

  if (loading) {
    return <div className="loader"><p>Loading post data...</p></div>;
  }

  if (error || !post) {
    return (
      <div className="error glass">
        <p className="error-message">{error || 'Post not found'}</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="title">Edit Post</h1>
      <PostForm 
        initialTitle={post.title} 
        initialBody={post.body}
        initialTags={post.tags}
        initialPublished={post.published}
        onSubmit={handleUpdate} 
        submitLabel="Save Changes" 
      />
    </div>
  );
}
