const apiUrl = 'https://glqsayxjvvnkmhejuqjz.supabase.co';
const publicKey = 'sb_publishable_Qj9arKK4QNhVttXhRMX1kA_qIp7U9Ed';
const website = 'https://lelekathoughts.vercel.app';
const authCallback = 'io.lelekathoughts.app://login-callback';
// Public anon JWT, required by the existing account proxy. No privileged key.
const publicAnonJwt =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdscXNheXhqdnZua21oZWp1cWp6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxNjk4MDEsImV4cCI6MjEwOTc0NTgwMX0.A0HZDgs3VJQ316kxIE0RHX1EraVAMYnqhZ38A19EDcs';
const topics = [
  'Фото',
  'Дизайн',
  'Музика',
  'Письмо',
  'Розробка',
  'Кіно',
  'Мистецтво',
  'Кераміка',
  'Мода',
  'Подорожі',
];
const postSelect =
    '*,author:profiles!posts_author_id_fkey(*),thread:threads(*),likes(user_id),comments(id),reposts(user_id)';
