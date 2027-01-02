'use server';

import { createCommunity, createPost, joinCommunity } from '../lib/sphere-mutations';
import { decideLeaveRequest, leaveCommunity } from '../lib/sphere-membership';
import {
  commentOnPost,
  decideJoin,
  deletePost,
  reportPost,
  updatePost,
} from '../lib/sphere-post-mutations';

export async function createCommunityAction(formData: FormData) {
  return createCommunity(formData);
}

export async function joinCommunityAction(formData: FormData) {
  return joinCommunity(formData);
}

export async function leaveCommunityAction(formData: FormData) {
  return leaveCommunity(formData);
}

export async function decideLeaveRequestAction(formData: FormData) {
  return decideLeaveRequest(formData);
}

export async function decideJoinAction(formData: FormData) {
  return decideJoin(formData);
}

export async function createPostAction(formData: FormData) {
  return createPost(formData);
}

export async function updatePostAction(formData: FormData) {
  return updatePost(formData);
}

export async function commentAction(formData: FormData) {
  return commentOnPost(formData);
}

export async function deletePostAction(formData: FormData) {
  return deletePost(formData);
}

export async function reportPostAction(formData: FormData) {
  return reportPost(formData);
}
