export interface Person {
  id: number;
  name: string;
  qq: string;
  avatar: string;
  bio: string;
  dept: string;
  followers: number;
  score: number;
  link: string;
  role: Role;
  credential?: string;
  ban?: string;
  canMessage?: boolean;
  lists?: Record<string, number[] | null>;
  links?: { label: string; url: string }[];
}
export type Role = '超级管理员' | '管理员' | '社团成员' | '游客';
export interface Media {
  src: string;
  video?: boolean;
}
export interface Reply {
  id: number;
  author: number;
  body: string;
  time: number;
  parent?: number;
  likes: number;
  media?: Media[];
}
export interface Post {
  id: number;
  title: string;
  body: string;
  author: number;
  zone: string;
  likes: number;
  saved: number;
  time: number;
  ratio: number;
  media: Media[];
  cover: string;
  comments: Reply[];
}
export interface Report {
  id: number;
  kind: string;
  target: number;
  description: string;
  reason: string;
  status: string;
  post?: number;
  note?: string;
  evidence?: Media[];
}
export interface Chat {
  from: number;
  text: string;
  time: number;
  media?: Media[];
}
export interface Department {
  name: string;
  intro: string;
  leader: string;
  statement: string;
  image: string;
}
export interface Activity {
  title: string;
  body: string;
  image: string;
  date: string;
}
export type Draft = Pick<Post, 'zone' | 'title' | 'body' | 'media' | 'cover' | 'ratio'> & {
  edited?: number;
  savedAt?: number;
};
