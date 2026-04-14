import React from 'react';
import { useNavigate } from 'react-router-dom';
import { createPostApi } from '../api';
import PostForm from '../components/PostForm';

export default function CreatePost() {
  const navigate = useNavigate();

  const handleCreate = async (title: string, body: string, tags: string[], published: boolean) => {
    const post = await createPostApi(title, body, tags, published);
    navigate(`/posts/${post.slug}`);
  };

  return (
    <div>
      <h1 className="title">Create New Post</h1>
      <PostForm onSubmit={handleCreate} submitLabel="Publish Post" />
    </div>
  );
}
