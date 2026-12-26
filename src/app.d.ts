// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
/// <reference types="@sveltejs/kit" />

interface User {
 id: string;
 username: string;
 avatar: string | null;
 hasSeenWelcome?: boolean;
}

declare global {
 namespace App {
  // interface Error {}
  interface Locals {
   user?: User | null;
  }
  // interface PageData {}
  interface PageState {
   /** The guild view below lg: Chat and Features are shallow entries over the page. */
   view?: 'main' | 'chat' | 'features';
   /** The server picker is open: Back closes it. */
   picker?: boolean;
   /** A dialog is open: Back closes it. Holds that dialog's id. */
   modal?: number;
  }
  interface Platform {
   /** Cloudflare's request context; missing outside a Worker. */
   ctx?: { waitUntil(promise: Promise<unknown>): void };
  }
 }
}

export {};

declare module '@fortawesome/pro-solid-svg-icons/index.es' {
 export * from '@fortawesome/pro-solid-svg-icons';
}

interface PageData {}
